package com.example.backend.service.Impl;


import com.example.backend.dto.request.DriverStatusRequest;
import com.example.backend.dto.request.LocationUpdateRequest;
import com.example.backend.exception.ErrorCode;
import com.example.backend.exception.ErrorException;
import com.example.backend.model.Driver;
import com.example.backend.repository.DriverRepo;
import com.example.backend.service.DriverService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.mongodb.core.geo.GeoJsonPoint;
import org.springframework.stereotype.Service;

@Service
@Slf4j
@RequiredArgsConstructor
public class DriverImpl implements DriverService {

    private final DriverRepo driverRepo;

    @Override
    public Driver updateStatus(String driverId, DriverStatusRequest req) {
        Driver driver = driverRepo.findById(driverId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "Tài xế không tồn tại"));

        driver.setOnline(req.isOnline());

        // Cập nhật vị trí khi bật online
        if (req.isOnline() && req.getLat() != 0 && req.getLng() != 0) {
            driver.setCurrentLocation(new GeoJsonPoint(req.getLng(), req.getLat()));
        }

        // Nếu offline thì không isBusy nữa (driver tự tắt app)
        if (!req.isOnline()) {
            driver.setBusy(false);
        }

        driverRepo.save(driver);
        log.info("Driver {} status → online={}, location updated={}", driverId, req.isOnline(), req.getLat() != 0);
        return driver;
    }

    @Override
    public Driver updateLocation(String driverId, LocationUpdateRequest req) {
        Driver driver = driverRepo.findById(driverId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "Tài xế không tồn tại"));

        driver.setCurrentLocation(new GeoJsonPoint(req.getLng(), req.getLat()));
        driverRepo.save(driver);
        return driver;
    }
}
