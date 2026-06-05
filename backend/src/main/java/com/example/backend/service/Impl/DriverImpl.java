package com.example.backend.service.Impl;

import com.example.backend.dto.request.DriverStatusRequest;
import com.example.backend.dto.request.LocationUpdateRequest;
import com.example.backend.dto.response.DriverPublicResponse;
import com.example.backend.dto.response.DriverStatusResponse;
import com.example.backend.exception.ErrorCode;
import com.example.backend.exception.ErrorException;
import com.example.backend.model.Driver;
import com.example.backend.model.User;
import com.example.backend.repository.DriverRepo;
import com.example.backend.repository.TripRepo;
import com.example.backend.repository.UserRepo;
import com.example.backend.service.DriverService;
import com.example.backend.service.RedisGeoService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.mongodb.core.geo.GeoJsonPoint;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

@Service
@Slf4j
@RequiredArgsConstructor
public class DriverImpl implements DriverService {

    private final DriverRepo      driverRepo;
    private final UserRepo        userRepo;
    private final RedisGeoImpl redisGeoService;
    private final TripRepo tripRepo;
    private final SimpMessagingTemplate messagingTemplate;

    // ─── PATCH /api/drivers/status ───────────────────────────────────────────
    @Override
    public Driver updateStatus(String driverId, DriverStatusRequest req) {
        Driver driver = driverRepo.findById(driverId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "Tài xế không tồn tại"));

        driver.setOnline(req.isOnline());

        String vehicleType = driver.getVehicle() != null ? driver.getVehicle().getType() : "UNKNOWN";

        if (req.isOnline()) {
            if (req.getLat() != 0 && req.getLng() != 0) {
                // Cold snapshot: ghi MongoDB 1 lần duy nhất khi bật online
                driver.setCurrentLocation(new GeoJsonPoint(req.getLng(), req.getLat()));

                // Hot layer: Redis GEO là nguồn sự thật real-time (<2ms)
                redisGeoService.updateDriverLocation(driverId, vehicleType, req.getLat(), req.getLng());
            }
        } else {
            // Tắt online: xóa khỏi Redis GEO pool
            // MongoDB giữ nguyên cold snapshot vị trí lần online cuối — không xóa, không cập nhật
            driver.setBusy(false);
            redisGeoService.removeDriverLocation(driverId, vehicleType);
        }

        driverRepo.save(driver);
        log.info("Driver {} → online={}, Redis GEO synced", driverId, req.isOnline());
        return driver;
    }

    // ─── PATCH /api/drivers/location ─────────────────────────────────────────
    @Override
    public Driver updateLocation(String driverId, LocationUpdateRequest req) {
        Driver driver = driverRepo.findById(driverId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "Tài xế không tồn tại"));

        // Chỉ ghi Redis — không đụng MongoDB (cold snapshot chỉ cập nhật khi bật/tắt online)
        String vehicleType = driver.getVehicle() != null ? driver.getVehicle().getType() : "UNKNOWN";
        redisGeoService.updateDriverLocation(driverId, vehicleType, req.getLat(), req.getLng());

        // Push realtime sang customer nếu đang trong chuyến MATCHED
        tripRepo.findFirstByDriverIdAndStatusIn(driverId,
                        List.of("MATCHED", "IN_PROGRESS"))
                .ifPresent(trip -> {
                    messagingTemplate.convertAndSend(
                            "/topic/customer/" + trip.getCustomerId(),
                            Map.of("type",      "DRIVER_LOCATION",
                                    "driverLat", req.getLat(),
                                    "driverLng", req.getLng())
                    );
                });
        log.debug("Driver {} location updated in Redis only (lat={}, lng={})",
                driverId, req.getLat(), req.getLng());
        return driver;
    }

    // ─── GET /api/drivers/me ─────────────────────────────────────────────────
    @Override
    public DriverStatusResponse getDriverStatus(String driverId) {
        Driver driver = driverRepo.findById(driverId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND));

        // Đọc vị trí từ Redis (hot layer) — nguồn sự thật
        // Nếu Redis miss (driver offline / TTL hết) thì trả null, không fallback MongoDB
        // vì snapshot MongoDB là vị trí lần online cuối, không còn meaningful khi offline
        double[] redisLoc = redisGeoService.getDriverLocation(driverId);

        return DriverStatusResponse.builder()
                .id(driver.getId())
                .isOnline(driver.isOnline())
                .isBusy(driver.isBusy())
                .rating(driver.getRating())
                .totalTrips(driver.getTotalTrips())
                .currentLat(redisLoc != null ? redisLoc[0] : null)
                .currentLng(redisLoc != null ? redisLoc[1] : null)
                .build();
    }

    // ─── GET /api/drivers/{driverId}/profile ─────────────────────────────────
    @Override
    public DriverPublicResponse getDriverPublicProfile(String driverId) {
        Driver driver = driverRepo.findById(driverId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "Tài xế không tồn tại"));
        User user = userRepo.findById(driverId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "Tài xế không tồn tại"));

        return DriverPublicResponse.builder()
                .driverId(driver.getId())
                .rating(driver.getRating())
                .name(user.getFullName())
                .totalTrips(driver.getTotalTrips())
                .vehicleType  (driver.getVehicle() != null ? driver.getVehicle().getType()        : null)
                .vehicleModel (driver.getVehicle() != null ? driver.getVehicle().getModel()       : null)
                .plateNumber  (driver.getVehicle() != null ? driver.getVehicle().getPlateNumber() : null)
                .build();
    }
}