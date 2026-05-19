package com.example.backend.service.Impl;

import com.example.backend.dto.request.TripRequest;
import com.example.backend.dto.response.TripResponse;
import com.example.backend.enums.RideRequestStatus;
import com.example.backend.enums.TripStatus;
import com.example.backend.exception.ErrorCode;
import com.example.backend.exception.ErrorException;
import com.example.backend.model.*;
import com.example.backend.repository.*;
import com.example.backend.service.TripService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.geo.GeoJsonPoint;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.NearQuery;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Slf4j
@RequiredArgsConstructor
public class TripImpl implements TripService {

    private final TripRepo tripRepo;
    private final DriverRepo driverRepo;
    private final RideRequestRepo rideRequestRepo;
    private final MongoTemplate mongoTemplate;
    private final SimpMessagingTemplate messagingTemplate;

    private static final int DRIVER_TIMEOUT_MINUTES = 30;
    private static final double MAX_RADIUS_KM = 50.0;

    // ─── 1. Customer đặt chuyến ───
    @Override
    public TripResponse bookRide(String customerId, TripRequest req) {

        // GUARD: Kiểm tra customer đang có chuyến chưa hoàn thành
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
                        .location(new GeoJsonPoint(req.getPickupLng(), req.getPickupLat()))
                        .build())
                .destination(LocationInfo.builder()
                        .address(req.getDestinationAddress())
                        .location(new GeoJsonPoint(req.getDestinationLng(), req.getDestinationLat()))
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

        boolean sent = assignNextDriver(trip.getId(), new HashSet<>());

        if (!sent) {
            trip.setStatus(TripStatus.CANCELLED.name());
            tripRepo.save(trip);
            return TripResponse.builder()
                    .tripId(trip.getId())
                    .status(TripStatus.CANCELLED.name())
                    .message("Không tìm thấy tài xế. Vui lòng thử lại sau.")
                    .build();
        }

        return TripResponse.builder()
                .tripId(trip.getId())
                .status(TripStatus.SEARCHING.name())
                .message("Đang tìm tài xế...")
                .build();
    }

    // ─── 2. Tìm tài xế gần nhất ───
    public boolean assignNextDriver(String tripId, Set<String> excludedDriverIds) {
        Trip trip = tripRepo.findById(tripId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND));

        GeoJsonPoint pickup = trip.getPickup().getLocation();

        // 1. Tìm tất cả các driverId đang có trạng thái PENDING ở bảng RideRequest để tránh gửi trùng
        Set<String> busyPendingDriverIds = rideRequestRepo.findByStatus(RideRequestStatus.PENDING.name())
                .stream()
                .map(RideRequest::getDriverId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        // 2. Gộp danh sách tài xế đã từ chối chuyến này + tài xế đang bận suy nghĩ chuyến khác
        Set<String> finalExcludedIds = new HashSet<>(excludedDriverIds);
        finalExcludedIds.addAll(busyPendingDriverIds);

        // 3. Chuyển đổi danh sách String ID sang dạng org.bson.types.ObjectId để truy vấn chuẩn trong MongoDB
        List<org.bson.types.ObjectId> objectIdExclusions = finalExcludedIds.stream()
                .filter(id -> id != null && !id.trim().isEmpty())
                .map(id -> new org.bson.types.ObjectId(id))
                .collect(Collectors.toList());

        // 4. Tạo câu truy vấn GeoNear tìm tài xế gần nhất thỏa mãn điều kiện
        NearQuery nearQuery = NearQuery
                .near(pickup.getX(), pickup.getY())
                .maxDistance(MAX_RADIUS_KM, org.springframework.data.geo.Metrics.KILOMETERS)
                .spherical(true)
                .query(new Query(
                        Criteria.where("isOnline").is(true)
                                .and("isBusy").is(false)
                                .and("vehicle.type").is(trip.getVehicleType())
                                .and("_id").nin(objectIdExclusions)
                ));

        var results = mongoTemplate.geoNear(nearQuery, Driver.class);

        // Nếu không tìm thấy tài xế nào khả dụng trong bán kính
        if (results.getContent().isEmpty()) {
            log.info("No available driver found for trip {}", tripId);
            return false;
        }

        // Lấy tài xế gần nhất từ kết quả định vị tọa độ
        Driver driver = results.getContent().get(0).getContent();

        // 5. Tạo một bản ghi RideRequest mới phát tới tài xế được chọn
        RideRequest request = RideRequest.builder()
                .tripId(tripId)
                .driverId(driver.getId())
                .status(RideRequestStatus.PENDING.name())
                .sentAt(LocalDateTime.now())
                .expiredAt(LocalDateTime.now().plusSeconds(DRIVER_TIMEOUT_MINUTES))
                .build();

        rideRequestRepo.save(request);

        // 6. Đẩy tín hiệu WebSocket thời gian thực báo về app tài xế
        notifyDriver(driver, trip, request.getId());

        log.info("Ride request {} sent to driver {} for trip {}", request.getId(), driver.getId(), tripId);
        return true;
    }

    // ─── 3. Tài xế nhận chuyến ───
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

        driver.setBusy(true);
        driverRepo.save(driver);

        // Tính ETA tài xế → điểm đón
        EtaResult eta = calcEta(driver, trip);

        // Notify customer kèm ETA và vị trí tài xế
        notifyCustomerMatched(trip.getCustomerId(), driver, trip.getId(), eta);

        return TripResponse.builder()
                .tripId(trip.getId())
                .status(TripStatus.MATCHED.name())
                .message("Tài xế đã nhận chuyến!")
                .customerId(trip.getCustomerId())
                .etaMinutes(eta.minutes)
                .driverDistanceKm(eta.distanceKm)
                .driver(TripResponse.DriverInfo.builder()
                        .driverId(driver.getId())
                        .rating(driver.getRating())
                        .lat(driver.getCurrentLocation() != null ? driver.getCurrentLocation().getY() : 0)
                        .lng(driver.getCurrentLocation() != null ? driver.getCurrentLocation().getX() : 0)
                        .build())
                .build();
    }

    // ─── 4. Tài xế từ chối ───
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

    // ─── 5. Hoàn thành chuyến ───
    @Override
    public TripResponse completeTrip(String driverUserId, String tripId) {
        Driver driver = driverRepo.findById(driverUserId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "Tài xế không tồn tại"));

        Trip trip = tripRepo.findById(tripId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "Chuyến không tồn tại"));

        // Chỉ driver được assign mới được complete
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

        // Notify customer chuyến hoàn thành
        notifyCustomerSimple(trip.getCustomerId(), "COMPLETED", tripId);

        log.info("Trip {} completed by driver {}", tripId, driverUserId);

        return TripResponse.builder()
                .tripId(tripId)
                .status(TripStatus.COMPLETED.name())
                .message("Chuyến đã hoàn thành!")
                .build();
    }

    // ─── 6. Xử lý khi timeout/reject ───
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

        boolean sent = assignNextDriver(tripId, triedDriverIds);

        if (!sent) {
            trip.setStatus(TripStatus.CANCELLED.name());
            tripRepo.save(trip);
            notifyCustomerSimple(trip.getCustomerId(), "CANCELLED", tripId);
        }
    }

    @Override
    public TripResponse getActiveTrip(String userId, String role) {
        List<String> activeStatuses = List.of(
                TripStatus.SEARCHING.name(),
                TripStatus.MATCHED.name(),
                TripStatus.IN_PROGRESS.name()
        );

        Optional<Trip> tripOpt;

        if ("DRIVER".equals(role)) {
            tripOpt = tripRepo.findFirstByDriverIdAndStatusIn(userId, activeStatuses);
        } else {
            tripOpt = tripRepo.findFirstByCustomerIdAndStatusIn(userId, activeStatuses);
        }

        if (tripOpt.isEmpty()) {
            // Không có chuyến active → trả null data, FE sẽ hiển thị IDLE
            return TripResponse.builder()
                    .status("IDLE")
                    .build();
        }

        Trip trip = tripOpt.get();

        TripResponse.TripResponseBuilder builder = TripResponse.builder()
                .tripId(trip.getId())
                .status(trip.getStatus())
                .pickup(trip.getPickup() != null ? trip.getPickup().getAddress() : null)
                .destination(trip.getDestination() != null ? trip.getDestination().getAddress() : null)
                .price(trip.getPrice())
                .distanceKm(trip.getDistanceKm());

        // Nếu đã MATCHED → kèm thông tin driver
        if (TripStatus.MATCHED.name().equals(trip.getStatus()) && trip.getDriverId() != null) {
            driverRepo.findById(trip.getDriverId()).ifPresent(driver -> {
                EtaResult eta = calcEta(driver, trip);
                builder.etaMinutes(eta.minutes())
                        .driverDistanceKm(eta.distanceKm())
                        .driver(TripResponse.DriverInfo.builder()
                                .driverId(driver.getId())
                                .rating(driver.getRating())
                                .lat(driver.getCurrentLocation() != null
                                        ? driver.getCurrentLocation().getY() : 0)
                                .lng(driver.getCurrentLocation() != null
                                        ? driver.getCurrentLocation().getX() : 0)
                                .build());
            });
        }

        return builder.build();
    }

    @Override
    public TripResponse cancelTrip(String customerId, String tripId) {
        Trip trip = tripRepo.findById(tripId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "Chuyến không tồn tại"));

        // Chỉ customer của chuyến mới được hủy
        if (!trip.getCustomerId().equals(customerId))
            throw new ErrorException(ErrorCode.FORBIDDEN);

        // Chỉ hủy được khi đang SEARCHING hoặc MATCHED
        if (!List.of(TripStatus.SEARCHING.name(), TripStatus.MATCHED.name())
                .contains(trip.getStatus())) {
            throw new ErrorException(ErrorCode.INVALID,
                    "Không thể hủy chuyến ở trạng thái " + trip.getStatus());
        }

        trip.setStatus(TripStatus.CANCELLED.name());
        tripRepo.save(trip);

        // Nếu đã MATCHED → giải phóng driver
        if (trip.getDriverId() != null) {
            driverRepo.findById(trip.getDriverId()).ifPresent(driver -> {
                driver.setBusy(false);
                driverRepo.save(driver);
                // Báo driver biết chuyến bị hủy
                notifyDriverCancelled(driver.getId(), tripId);
            });
        }

        // Hủy tất cả RideRequest PENDING của chuyến này
        List<RideRequest> pendingRequests = rideRequestRepo.findByTripIdAndStatus(tripId, RideRequestStatus.PENDING.name());
        pendingRequests.forEach(req -> {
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

    // Helper notify driver bị hủy chuyến
    private void notifyDriverCancelled(String driverId, String tripId) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("type", "TRIP_CANCELLED");
        payload.put("tripId", tripId);
        messagingTemplate.convertAndSend("/topic/driver/" + driverId, payload);
    }

    // ─── Helpers ───

    // Tính ETA dùng Haversine (km) rồi chia tốc độ trung bình 25km/h trong nội thành
    private EtaResult calcEta(Driver driver, Trip trip) {
        if (driver.getCurrentLocation() == null) return new EtaResult(0, 5);

        double driverLat = driver.getCurrentLocation().getY();
        double driverLng = driver.getCurrentLocation().getX();
        double pickupLat = trip.getPickup().getLocation().getY();
        double pickupLng = trip.getPickup().getLocation().getX();

        double distKm = haversine(driverLat, driverLng, pickupLat, pickupLng);
        int etaMin = (int) Math.max(1, Math.ceil(distKm / 25.0 * 60));

        return new EtaResult(Math.round(distKm * 10.0) / 10.0, etaMin);
    }

    private double haversine(double lat1, double lng1, double lat2, double lng2) {
        final int R = 6371;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    private record EtaResult(double distanceKm, int minutes) {}

    private void notifyDriver(Driver driver, Trip trip, String requestId) {
        if (driver.getId() == null) return;
        Map<String, Object> payload = new HashMap<>();
        payload.put("type", "NEW_RIDE_REQUEST");
        payload.put("requestId", requestId);
        payload.put("tripId", trip.getId());
        payload.put("customerId", trip.getCustomerId());
        payload.put("pickup", trip.getPickup().getAddress());
        payload.put("destination", trip.getDestination().getAddress());
        payload.put("price", trip.getPrice());
        payload.put("distanceKm", trip.getDistanceKm());
        // Lấy tọa độ X (Lng) và Y (Lat) từ thực thể GeoJsonPoint của MongoDB
        if (trip.getPickup() != null && trip.getPickup().getLocation() != null) {
            payload.put("pickupLng", trip.getPickup().getLocation().getX());
            payload.put("pickupLat", trip.getPickup().getLocation().getY());
        }
        if (trip.getDestination() != null && trip.getDestination().getLocation() != null) {
            payload.put("destinationLng", trip.getDestination().getLocation().getX());
            payload.put("destinationLat", trip.getDestination().getLocation().getY());
        }
        log.info("SEND TO DRIVER TOPIC: /topic/driver/{}", driver.getId());
        messagingTemplate.convertAndSend("/topic/driver/" + driver.getId(), payload);
    }

    private void notifyCustomerMatched(String customerId, Driver driver,
                                       String tripId, EtaResult eta) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("type", "MATCHED");
        payload.put("tripId", tripId);
        payload.put("driverId", driver.getId());
        payload.put("rating", driver.getRating());
        payload.put("etaMinutes", eta.minutes());
        payload.put("driverDistanceKm", eta.distanceKm());
        if (driver.getCurrentLocation() != null) {
            payload.put("driverLat", driver.getCurrentLocation().getY());
            payload.put("driverLng", driver.getCurrentLocation().getX());
        }
        messagingTemplate.convertAndSend("/topic/customer/" + customerId, payload);
    }

    private void notifyCustomerSimple(String customerId, String type, String tripId) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("type", type);
        payload.put("tripId", tripId);
        messagingTemplate.convertAndSend("/topic/customer/" + customerId, payload);
    }
}