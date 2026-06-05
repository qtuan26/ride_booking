package com.example.backend.service.Impl;

import com.example.backend.config.RabbitMQConfig;
import com.example.backend.dto.request.RideAssignmentMessage;
import com.example.backend.dto.request.TripRequest;
import com.example.backend.dto.response.TripHistoryResponse;
import com.example.backend.dto.response.TripResponse;
import com.example.backend.enums.RideRequestStatus;
import com.example.backend.enums.TripStatus;
import com.example.backend.exception.ErrorCode;
import com.example.backend.exception.ErrorException;
import com.example.backend.model.*;
import com.example.backend.repository.*;
import com.example.backend.service.RedisGeoService;
import com.example.backend.service.TripService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Slf4j
@RequiredArgsConstructor
public class TripImpl implements TripService {

    private final TripRepo             tripRepo;
    private final DriverRepo           driverRepo;
    private final RideRequestRepo      rideRequestRepo;
    private final SimpMessagingTemplate messagingTemplate;
    private final RabbitTemplate       rabbitTemplate;
    private final RedisGeoService      redisGeoService;   // ← thay MongoTemplate GeoNear

    private static final int    DRIVER_TIMEOUT_SECONDS = 30;
    private static final double MAX_RADIUS_KM          = 50.0;

    // ─── 1. Customer đặt chuyến ──────────────────────────────────────────────
    @Override
    public TripResponse bookRide(String customerId, TripRequest req) {

        // GUARD: customer đang có chuyến chưa hoàn thành?
        Optional<Trip> activeTrip = tripRepo.findFirstByCustomerIdAndStatusIn(
                customerId,
                List.of(TripStatus.SEARCHING.name(), TripStatus.MATCHED.name(), TripStatus.IN_PROGRESS.name())
        );
        if (activeTrip.isPresent()) {
            Trip existing = activeTrip.get();
            throw new ErrorException(ErrorCode.INVALID,
                    "Bạn đang có chuyến " + existing.getStatus() + ". Vui lòng hoàn thành trước.");
        }

        Trip trip = Trip.builder()
                .customerId(customerId)
                .status(TripStatus.SEARCHING.name())
                .pickup(LocationInfo.builder()
                        .address(req.getPickupAddress())
                        .location(new org.springframework.data.mongodb.core.geo.GeoJsonPoint(
                                req.getPickupLng(), req.getPickupLat()))
                        .build())
                .destination(LocationInfo.builder()
                        .address(req.getDestinationAddress())
                        .location(new org.springframework.data.mongodb.core.geo.GeoJsonPoint(
                                req.getDestinationLng(), req.getDestinationLat()))
                        .build())
                .distanceKm(req.getDistanceKm())
                .durationMinutes(req.getDurationMinutes())
                .price(req.getPrice())
                .currency("VND")
                .paymentMethod(req.getPaymentMethod())
                .vehicleType(req.getVehicleType())
                .createdAt(LocalDateTime.now())
                .build();

        trip = tripRepo.save(trip);

        // Ném vào RabbitMQ với excluded set rỗng
        rabbitTemplate.convertAndSend(RabbitMQConfig.RIDE_ASSIGNMENT_QUEUE,
                new RideAssignmentMessage(trip.getId(), new HashSet<>()),
                msg -> { msg.getMessageProperties().setPriority(1); return msg; });

        log.info("Pushed trip {} to ride-assignment-queue", trip.getId());

        return TripResponse.builder()
                .tripId(trip.getId())
                .status(TripStatus.SEARCHING.name())
                .message("Đang tìm tài xế...")
                .build();
    }

    // ─── 2. Tìm tài xế gần nhất qua Redis GEO ────────────────────────────────
    public boolean assignNextDriver(String tripId, Set<String> excludedDriverIds) {
        Trip trip = tripRepo.findById(tripId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND));

        double pickupLat = trip.getPickup().getLocation().getY();
        double pickupLng = trip.getPickup().getLocation().getX();

        // 1. Gộp excluded: tài xế đã từ chối + tài xế đang bận với chuyến khác (PENDING)
        Set<String> busyPendingDriverIds = rideRequestRepo
                .findByStatus(RideRequestStatus.PENDING.name())
                .stream()
                .map(RideRequest::getDriverId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Set<String> finalExcluded = new HashSet<>(excludedDriverIds);
        finalExcluded.addAll(busyPendingDriverIds);

        // 2. Query Redis GEO — O(N+log M) ~1-2ms
        List<String> nearbyIds = redisGeoService.findNearbyDriverIds(
                trip.getVehicleType(),
                pickupLat, pickupLng,
                MAX_RADIUS_KM,
                finalExcluded,
                1   // chỉ cần người gần nhất
        );

        if (nearbyIds.isEmpty()) {
            log.info("No available driver in Redis GEO for trip {}", tripId);
            return false;
        }

        String driverId = nearbyIds.get(0);

        // 3. Load driver từ MongoDB (chỉ cần metadata: id, rating, vehicle...)
        Driver driver = driverRepo.findById(driverId)
                .orElse(null);

        // Có thể driver đã offline / bị xóa giữa chừng → bỏ qua, thử lại lần sau
        if (driver == null || !driver.isOnline() || driver.isBusy()) {
            log.warn("Driver {} from Redis GEO is stale (offline/busy), skipping", driverId);
            // Xóa khỏi Redis nếu không còn valid
            if (driver != null) {
                redisGeoService.removeDriverLocation(driverId, trip.getVehicleType());
            }
            // Re-queue với driverId này vào excluded để thử lại ngay
            finalExcluded.add(driverId);
            return assignNextDriver(tripId, finalExcluded);
        }

        // 4. Tạo RideRequest gửi tài xế
        RideRequest request = RideRequest.builder()
                .tripId(tripId)
                .driverId(driverId)
                .status(RideRequestStatus.PENDING.name())
                .sentAt(LocalDateTime.now())
                .expiredAt(LocalDateTime.now().plusSeconds(DRIVER_TIMEOUT_SECONDS))
                .build();

        rideRequestRepo.save(request);

        // 5. WebSocket notify tài xế
        notifyDriver(driver, trip, request.getId());

        log.info("Ride request {} sent to driver {} (Redis GEO) for trip {}",
                request.getId(), driverId, tripId);
        return true;
    }

    // ─── 3. Tài xế nhận chuyến ───────────────────────────────────────────────
    @Override
    public TripResponse acceptRide(String driverUserId, String requestId) {
        Driver driver = driverRepo.findById(driverUserId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "Tài xế không tồn tại"));

        RideRequest request = rideRequestRepo.findById(requestId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "Yêu cầu không tồn tại"));

        if (!request.getDriverId().equals(driver.getId()))
            throw new ErrorException(ErrorCode.FORBIDDEN);

        if (!request.getStatus().equals(RideRequestStatus.PENDING.name()))
            throw new ErrorException(ErrorCode.INVALID, "Yêu cầu đã hết hạn hoặc đã xử lý");

        if (LocalDateTime.now().isAfter(request.getExpiredAt())) {
            request.setStatus(RideRequestStatus.EXPIRED.name());
            rideRequestRepo.save(request);
            throw new ErrorException(ErrorCode.INVALID, "Yêu cầu đã hết hạn");
        }

        request.setStatus(RideRequestStatus.ACCEPTED.name());
        rideRequestRepo.save(request);

        Trip trip = tripRepo.findById(request.getTripId())
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND));
        trip.setDriverId(driver.getId());
        trip.setStatus(TripStatus.MATCHED.name());
        tripRepo.save(trip);

        // Đánh dấu busy trong MongoDB
        driver.setBusy(true);
        driverRepo.save(driver);

        // Tính ETA TRƯỚC khi xóa Redis — driver:loc vẫn còn tồn tại ở bước này
        EtaResult eta = calcEtaFromRedis(driver, trip);

        // Xóa khỏi GEO matching pool SAU KHI đã đọc xong vị trí
        // Giữ lại driver:loc để tiếp tục tracking trong chuyến
        String vehicleType = driver.getVehicle() != null ? driver.getVehicle().getType() : "UNKNOWN";
        redisGeoService.removeFromMatchingPool(driver.getId(), vehicleType);

        notifyCustomerMatched(trip.getCustomerId(), driver, trip.getId(), eta);

        return TripResponse.builder()
                .tripId(trip.getId())
                .status(TripStatus.MATCHED.name())
                .message("Tài xế đã nhận chuyến!")
                .customerId(trip.getCustomerId())
                .etaMinutes(eta.minutes())
                .driverDistanceKm(eta.distanceKm())
                .driver(TripResponse.DriverInfo.builder()
                        .driverId(driver.getId())
                        .rating(driver.getRating())
                        .lat(eta.driverLat())
                        .lng(eta.driverLng())
                        .build())
                .build();
    }

    // ─── 4. Tài xế từ chối ───────────────────────────────────────────────────
    @Override
    public TripResponse rejectRide(String driverUserId, String requestId) {
        Driver driver = driverRepo.findById(driverUserId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND));

        RideRequest request = rideRequestRepo.findById(requestId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND));

        if (!request.getDriverId().equals(driver.getId()))
            throw new ErrorException(ErrorCode.FORBIDDEN);

        request.setStatus(RideRequestStatus.REJECTED.name());
        rideRequestRepo.save(request);
        handleExpiredOrRejected(request);

        return TripResponse.builder()
                .tripId(request.getTripId())
                .status(TripStatus.SEARCHING.name())
                .message("Đang tìm tài xế khác...")
                .build();
    }

    // ─── 5. Hoàn thành chuyến ────────────────────────────────────────────────
    @Override
    public TripResponse completeTrip(String driverUserId, String tripId) {
        Driver driver = driverRepo.findById(driverUserId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "Tài xế không tồn tại"));

        Trip trip = tripRepo.findById(tripId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "Chuyến không tồn tại"));

        if (!driver.getId().equals(trip.getDriverId()))
            throw new ErrorException(ErrorCode.FORBIDDEN);

        if (!trip.getStatus().equals(TripStatus.MATCHED.name()) &&
                !trip.getStatus().equals(TripStatus.IN_PROGRESS.name()))
            throw new ErrorException(ErrorCode.INVALID, "Chuyến không ở trạng thái hợp lệ để hoàn thành");

        trip.setStatus(TripStatus.COMPLETED.name());
        tripRepo.save(trip);

        driver.setBusy(false);
        driver.setTotalTrips(driver.getTotalTrips() + 1);
        driverRepo.save(driver);

        // Tài xế hoàn thành chuyến → đưa lại vào Redis GEO pool (nếu vẫn online)
        // Vị trí hiện tại lấy từ Redis (heartbeat key), không dùng MongoDB cold snapshot
        if (driver.isOnline()) {
            double[] currentLoc = redisGeoService.getDriverLocation(driver.getId());
            if (currentLoc != null) {
                String vehicleType = driver.getVehicle() != null ? driver.getVehicle().getType() : "UNKNOWN";
                redisGeoService.updateDriverLocation(driver.getId(), vehicleType, currentLoc[0], currentLoc[1]);
            }
            // currentLoc == null nghĩa là heartbeat TTL đã hết trong lúc chạy chuyến
            // → không re-add vào pool, driver cần gửi location update mới
        }

        notifyCustomerSimple(trip.getCustomerId(), "COMPLETED", tripId);
        log.info("Trip {} completed by driver {}", tripId, driverUserId);

        return TripResponse.builder()
                .tripId(tripId)
                .status(TripStatus.COMPLETED.name())
                .message("Chuyến đã hoàn thành!")
                .build();
    }

    // ─── 6. Xử lý timeout / reject → re-queue ────────────────────────────────
    @Override
    public void handleExpiredOrRejected(RideRequest failedRequest) {
        String tripId = failedRequest.getTripId();
        if (tripId == null) {
            log.warn("Skipping ride request {} — tripId is null", failedRequest.getId());
            return;
        }

        Trip trip = tripRepo.findById(tripId).orElse(null);
        if (trip == null || !trip.getStatus().equals(TripStatus.SEARCHING.name())) return;

        Set<String> triedDriverIds = rideRequestRepo.findByTripId(tripId)
                .stream()
                .map(RideRequest::getDriverId)
                .collect(Collectors.toSet());

        rabbitTemplate.convertAndSend(RabbitMQConfig.RIDE_ASSIGNMENT_QUEUE,
                new RideAssignmentMessage(tripId, triedDriverIds),
                msg -> { msg.getMessageProperties().setPriority(9); return msg; });

        log.info("Trip {} re-queued for next driver", tripId);
    }

    // ─── 7. Lấy chuyến đang active ───────────────────────────────────────────
    @Override
    public TripResponse getActiveTrip(String userId, String role) {
        List<String> activeStatuses = List.of(
                TripStatus.SEARCHING.name(), TripStatus.MATCHED.name(), TripStatus.IN_PROGRESS.name());

        Optional<Trip> tripOpt = "DRIVER".equals(role)
                ? tripRepo.findFirstByDriverIdAndStatusIn(userId, activeStatuses)
                : tripRepo.findFirstByCustomerIdAndStatusIn(userId, activeStatuses);

        if (tripOpt.isEmpty()) {
            return TripResponse.builder().status("IDLE").build();
        }

        Trip trip = tripOpt.get();
        TripResponse.TripResponseBuilder builder = TripResponse.builder()
                .tripId(trip.getId())
                .status(trip.getStatus())
                .pickup(trip.getPickup() != null ? trip.getPickup().getAddress() : null)
                .destination(trip.getDestination() != null ? trip.getDestination().getAddress() : null)
                .price(trip.getPrice())
                .distanceKm(trip.getDistanceKm());

        if (TripStatus.MATCHED.name().equals(trip.getStatus()) && trip.getDriverId() != null) {
            driverRepo.findById(trip.getDriverId()).ifPresent(driver -> {
                EtaResult eta = calcEtaFromRedis(driver, trip);
                builder.etaMinutes(eta.minutes())
                        .driverDistanceKm(eta.distanceKm())
                        .driver(TripResponse.DriverInfo.builder()
                                .driverId(driver.getId())
                                .rating(driver.getRating())
                                .lat(eta.driverLat())
                                .lng(eta.driverLng())
                                .build());
            });
        }

        return builder.build();
    }

    // ─── 8. Hủy chuyến ───────────────────────────────────────────────────────
    @Override
    public TripResponse cancelTrip(String customerId, String tripId) {
        Trip trip = tripRepo.findById(tripId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "Chuyến không tồn tại"));

        if (!trip.getCustomerId().equals(customerId))
            throw new ErrorException(ErrorCode.FORBIDDEN);

        if (!List.of(TripStatus.SEARCHING.name(), TripStatus.MATCHED.name()).contains(trip.getStatus()))
            throw new ErrorException(ErrorCode.INVALID, "Không thể hủy chuyến ở trạng thái " + trip.getStatus());

        trip.setStatus(TripStatus.CANCELLED.name());
        tripRepo.save(trip);

        if (trip.getDriverId() != null) {
            driverRepo.findById(trip.getDriverId()).ifPresent(driver -> {
                driver.setBusy(false);
                driverRepo.save(driver);

                // Đưa driver trở lại Redis GEO pool — dùng vị trí từ Redis, không MongoDB snapshot
                if (driver.isOnline()) {
                    double[] currentLoc = redisGeoService.getDriverLocation(driver.getId());
                    if (currentLoc != null) {
                        String vehicleType = driver.getVehicle() != null
                                ? driver.getVehicle().getType() : "UNKNOWN";
                        redisGeoService.updateDriverLocation(
                                driver.getId(), vehicleType, currentLoc[0], currentLoc[1]);
                    }
                }
                notifyDriverCancelled(driver.getId(), tripId);
            });
        }

        rideRequestRepo.findByTripIdAndStatus(tripId, RideRequestStatus.PENDING.name())
                .forEach(req -> {
                    req.setStatus(RideRequestStatus.EXPIRED.name());
                    rideRequestRepo.save(req);
                });

        log.info("Trip {} cancelled by customer {}", tripId, customerId);
        return TripResponse.builder()
                .tripId(tripId)
                .status(TripStatus.CANCELLED.name())
                .message("Chuyến đã được hủy.")
                .build();
    }

    // ─── 9. Lịch sử chuyến tài xế ────────────────────────────────────────────
    @Override
    public List<TripHistoryResponse> getDriverHistory(String driverId) {
        return tripRepo.findByDriverIdAndStatusOrderByCreatedAtDesc(driverId, TripStatus.COMPLETED.name())
                .stream()
                .map(t -> TripHistoryResponse.builder()
                        .tripId(t.getId())
                        .pickup         (t.getPickup()      != null ? t.getPickup().getAddress()      : null)
                        .destination    (t.getDestination() != null ? t.getDestination().getAddress() : null)
                        .distanceKm     (t.getDistanceKm())
                        .durationMinutes(t.getDurationMinutes())
                        .price          (t.getPrice())
                        .paymentMethod  (t.getPaymentMethod())
                        .vehicleType    (t.getVehicleType())
                        .createdAt      (t.getCreatedAt())
                        .build())
                .collect(Collectors.toList());
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────

    /**
     * Tính ETA từ Redis GEO — nguồn sự thật duy nhất cho vị trí real-time.
     * Nếu Redis miss (driver mất kết nối / TTL hết) → trả ETA mặc định 5 phút.
     * KHÔNG fallback MongoDB vì cold snapshot là vị trí lúc bật online, không còn chính xác.
     */
    private EtaResult calcEtaFromRedis(Driver driver, Trip trip) {
        double[] redisLoc = redisGeoService.getDriverLocation(driver.getId());
        if (redisLoc == null) {
            log.warn("Redis location miss for driver {} — returning default ETA", driver.getId());
            return new EtaResult(0.0, 5);
        }
        double driverLat = redisLoc[0];
        double driverLng = redisLoc[1];

        double pickupLat = trip.getPickup().getLocation().getY();
        double pickupLng = trip.getPickup().getLocation().getX();

        double distKm = haversine(driverLat, driverLng, pickupLat, pickupLng);
        int etaMin    = (int) Math.max(1, Math.ceil(distKm / 25.0 * 60));

        return new EtaResult(driverLat, driverLng, Math.round(distKm * 10.0) / 10.0, etaMin);
    }

    private double haversine(double lat1, double lng1, double lat2, double lng2) {
        final int R = 6371;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a    = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    // Extended EtaResult: thêm driverLat/Lng để trả về cho client
    private record EtaResult(double driverLat, double driverLng,
                             double distanceKm, int minutes) {
        EtaResult(double distanceKm, int minutes) {
            this(0, 0, distanceKm, minutes);
        }
    }

    private void notifyDriver(Driver driver, Trip trip, String requestId) {
        if (driver.getId() == null) return;
        Map<String, Object> payload = new HashMap<>();
        payload.put("type",        "NEW_RIDE_REQUEST");
        payload.put("requestId",   requestId);
        payload.put("tripId",      trip.getId());
        payload.put("customerId",  trip.getCustomerId());
        payload.put("pickup",      trip.getPickup().getAddress());
        payload.put("destination", trip.getDestination().getAddress());
        payload.put("price",       trip.getPrice());
        payload.put("distanceKm",  trip.getDistanceKm());
        if (trip.getPickup().getLocation() != null) {
            payload.put("pickupLng", trip.getPickup().getLocation().getX());
            payload.put("pickupLat", trip.getPickup().getLocation().getY());
        }
        if (trip.getDestination().getLocation() != null) {
            payload.put("destinationLng", trip.getDestination().getLocation().getX());
            payload.put("destinationLat", trip.getDestination().getLocation().getY());
        }
        log.info("WS → /topic/driver/{}", driver.getId());
        messagingTemplate.convertAndSend("/topic/driver/" + driver.getId(), payload);
    }

    private void notifyCustomerMatched(String customerId, Driver driver,
                                       String tripId, EtaResult eta) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("type",            "MATCHED");
        payload.put("tripId",          tripId);
        payload.put("driverId",        driver.getId());
        payload.put("rating",          driver.getRating());
        payload.put("etaMinutes",      eta.minutes());
        payload.put("driverDistanceKm", eta.distanceKm());
        payload.put("driverLat",       eta.driverLat());
        payload.put("driverLng",       eta.driverLng());
        messagingTemplate.convertAndSend("/topic/customer/" + customerId, payload);
    }

    private void notifyCustomerSimple(String customerId, String type, String tripId) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("type",   type);
        payload.put("tripId", tripId);
        messagingTemplate.convertAndSend("/topic/customer/" + customerId, payload);
    }

    private void notifyDriverCancelled(String driverId, String tripId) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("type",   "TRIP_CANCELLED");
        payload.put("tripId", tripId);
        messagingTemplate.convertAndSend("/topic/driver/" + driverId, payload);
    }
}