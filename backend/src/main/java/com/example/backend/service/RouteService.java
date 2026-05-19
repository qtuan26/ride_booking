package com.example.backend.service;

import com.example.backend.dto.response.RouteResponse;

public interface RouteService {
    RouteResponse getDriverRoute(String tripId, double driverLat, double driverLng);
}
