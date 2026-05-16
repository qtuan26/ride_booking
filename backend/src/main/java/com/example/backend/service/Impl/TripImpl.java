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
import org.springframework.data.mongodb.core.query.NearQuery;
import org.springframework.data.mongodb.core.query.Criteria;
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

    private static final int DRIVER_TIMEOUT_MINUTES = 20;
    // Max search radius in meters (5km)
    private static final double MAX_RADIUS_METERS = 50000;

    // ─────────────────────────────────────────
    // 1. Customer books a ride
    // ─────────────────────────────────────────
    @Override
    public TripResponse bookRide(String customerId, TripRequest req) {

        // Build & save the trip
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

        // Find the first nearest available driver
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

    // ─────────────────────────────────────────
    // 2. Find nearest driver & send request
    //    Returns false if no driver available
    // ─────────────────────────────────────────
    public boolean assignNextDriver(String tripId, Set<String> excludedDriverIds) {
        Trip trip = tripRepo.findById(tripId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND));

        GeoJsonPoint pickup = trip.getPickup().getLocation();

        // Build geospatial query: nearest driver within MAX_RADIUS, online, not busy
        NearQuery nearQuery = NearQuery
                .near(pickup.getX(), pickup.getY())   // lng, lat
                .maxDistance(MAX_RADIUS_METERS / 1000, org.springframework.data.geo.Metrics.KILOMETERS)
                .spherical(true)
                .query(new Query(
                        Criteria.where("isOnline").is(true)
                                .and("isBusy").is(false)
                                .and("_id").nin(
                                        excludedDriverIds.stream()
                                                .map(org.bson.types.ObjectId::new)
                                                .collect(Collectors.toList())
                                )
                ));

        // GeoResults returns drivers ordered nearest → farthest
        var results = mongoTemplate.geoNear(nearQuery, Driver.class);

        if (results.getContent().isEmpty()) {
            log.info("No available driver found for trip {}", tripId);
            return false;
        }

        Driver driver = results.iterator().next().getContent();

        // Create a PENDING ride_request
        RideRequest request = RideRequest.builder()
                .tripId(tripId)
                .driverId(driver.getId())
                .status(RideRequestStatus.PENDING.name())
                .sentAt(LocalDateTime.now())
                .expiredAt(LocalDateTime.now().plusMinutes(DRIVER_TIMEOUT_MINUTES))
                .build();

        rideRequestRepo.save(request);

        // Push WebSocket notification to the driver (via userId)
        notifyDriver(driver, trip, request.getId());

        log.info("Ride request {} sent to driver {} for trip {}", request.getId(), driver.getId(), tripId);
        return true;
    }

    // ─────────────────────────────────────────
    // 3. Driver accepts
    // ─────────────────────────────────────────
    @Override
    public TripResponse acceptRide(String driverUserId, String requestId) {
        Driver driver = driverRepo.findById(driverUserId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "Tài xế không tồn tại"));

        RideRequest request = rideRequestRepo.findById(requestId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "Yêu cầu không tồn tại"));

        // Guard: only the assigned driver can accept
        if (!request.getDriverId().equals(driver.getId())) {
            throw new ErrorException(ErrorCode.FORBIDDEN);
        }
        if (!request.getStatus().equals(RideRequestStatus.PENDING.name())) {
            throw new ErrorException(ErrorCode.INVALID, "Yêu cầu đã hết hạn hoặc đã xử lý");
        }
        if (LocalDateTime.now().isAfter(request.getExpiredAt())) {
            request.setStatus(RideRequestStatus.EXPIRED.name());
            rideRequestRepo.save(request);
            throw new ErrorException(ErrorCode.INVALID, "Yêu cầu đã hết hạn");
        }

        // Update ride_request
        request.setStatus(RideRequestStatus.ACCEPTED.name());
        rideRequestRepo.save(request);

        // Update trip
        Trip trip = tripRepo.findById(request.getTripId())
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND));
        trip.setDriverId(driver.getId());
        trip.setStatus(TripStatus.MATCHED.name());
        tripRepo.save(trip);

        // Mark driver as busy
        driver.setBusy(true);
        driverRepo.save(driver);

        // Notify customer via WebSocket
        notifyCustomer(trip.getCustomerId(), "MATCHED", driver, trip.getId());

        return TripResponse.builder()
                .tripId(trip.getId())
                .status(TripStatus.MATCHED.name())
                .message("Tài xế đã nhận chuyến!")
                .driver(TripResponse.DriverInfo.builder()
                        .driverId(driver.getId())
                        .rating(driver.getRating())
                        .build())
                .build();
    }

    // ─────────────────────────────────────────
    // 4. Driver rejects
    // ─────────────────────────────────────────
    @Override
    public TripResponse rejectRide(String driverUserId, String requestId) {
        Driver driver = driverRepo.findById(driverUserId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND));

        RideRequest request = rideRequestRepo.findById(requestId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND));

        if (!request.getDriverId().equals(driver.getId())) {
            throw new ErrorException(ErrorCode.FORBIDDEN);
        }

        request.setStatus(RideRequestStatus.REJECTED.name());
        rideRequestRepo.save(request);

        handleExpiredOrRejected(request);

        return TripResponse.builder()
                .tripId(request.getTripId())
                .status("SEARCHING")
                .message("Đang tìm tài xế khác...")
                .build();
    }

    // ─────────────────────────────────────────
    // 5. Shared: find next driver after reject/expire
    // ─────────────────────────────────────────
    public void handleExpiredOrRejected(RideRequest failedRequest) {
        String tripId = failedRequest.getTripId();


        if (tripId == null) {
            log.warn("Skipping ride request {} — tripId is null", failedRequest.getId());
            return;
        }
        Trip trip = tripRepo.findById(tripId).orElse(null);
        if (trip == null || !trip.getStatus().equals(TripStatus.SEARCHING.name())) return;

        // Collect all driver IDs already tried for this trip
        Set<String> triedDriverIds = rideRequestRepo.findByTripId(tripId)
                .stream()
                .map(RideRequest::getDriverId)
                .collect(Collectors.toSet());

        boolean sent = assignNextDriver(tripId, triedDriverIds);

        if (!sent) {
            trip.setStatus(TripStatus.CANCELLED.name());
            tripRepo.save(trip);
            // Notify customer no drivers available
            notifyCustomer(trip.getCustomerId(), "CANCELLED", null, tripId);
        }
    }

    // ─────────────────────────────────────────
    // Helpers — WebSocket notifications
    // ─────────────────────────────────────────
    private void notifyDriver(Driver driver, Trip trip, String requestId) {
        if (driver.getId() == null) {
            log.warn("Driver {} has no userId, skipping WebSocket notification", driver.getId());
            return;
        }
//        Map<String, Object> payload = Map.of(
//                "type", "NEW_RIDE_REQUEST",
//                "requestId", requestId,
//                "tripId", trip.getId(),
//                "pickup", trip.getPickup().getAddress(),
//                "destination", trip.getDestination().getAddress(),
//                "price", trip.getPrice(),
//                "distanceKm", trip.getDistanceKm()
//        );
//        // Push to /user/{userId}/queue/ride-request
//        messagingTemplate.convertAndSendToUser(
//                driver.getId(),
//                "/queue/ride-request",
//                payload
//        );
        Map<String, Object> payload = new HashMap<>();
        payload.put("type", "NEW_RIDE_REQUEST");
        payload.put("requestId", requestId);
        payload.put("tripId", trip.getId());
        payload.put("pickup", trip.getPickup().getAddress());
        payload.put("destination", trip.getDestination().getAddress());
        payload.put("price", trip.getPrice());
        payload.put("distanceKm", trip.getDistanceKm());
        // Dùng topic thay vì convertAndSendToUser
        log.info("SEND TO DRIVER TOPIC: {}", "/topic/driver/" + driver.getId());
        messagingTemplate.convertAndSend("/topic/driver/" + driver.getId(), payload);
    }

    private void notifyCustomer(String customerId, String type,
                                Driver driver, String tripId) {
//        Map<String, Object> payload = new HashMap<>();
//        payload.put("type", type);
//        payload.put("tripId", tripId);
//        if (driver != null) {
//            payload.put("driverId", driver.getId());
//            payload.put("rating", driver.getRating());
//        }
//        messagingTemplate.convertAndSendToUser(
//                customerId,
//                "/queue/trip-status",
//                payload
//        );
        Map<String, Object> payload = new HashMap<>();
        payload.put("type", type);
        payload.put("tripId", tripId);
        if (driver != null) {
            payload.put("driverId", driver.getId());
            payload.put("rating", driver.getRating());
        }
        messagingTemplate.convertAndSend("/topic/customer/" + customerId, payload);
    }
}
