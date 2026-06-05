package com.example.backend.service;

import com.example.backend.dto.request.DriverStatusRequest;
import com.example.backend.dto.request.LocationUpdateRequest;
import com.example.backend.dto.response.DriverPublicResponse;
import com.example.backend.dto.response.DriverStatusResponse;
import com.example.backend.model.Driver;

public interface DriverService {
    Driver updateStatus(String userId, DriverStatusRequest request);
    Driver updateLocation(String userId, LocationUpdateRequest request);
    DriverStatusResponse getDriverStatus(String driverId);
    DriverPublicResponse getDriverPublicProfile(String driverId);
}