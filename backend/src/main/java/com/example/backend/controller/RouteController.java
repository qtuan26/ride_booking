package com.example.backend.controller;

import com.example.backend.dto.response.RouteResponse;
import com.example.backend.security.JwtUtils;
import com.example.backend.service.RouteService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import com.example.backend.dto.request.ApiResource;

@RestController
@RequestMapping("api/route")
@RequiredArgsConstructor
public class RouteController {

    private final RouteService routeService;
    private final JwtUtils jwtUtils;

    /**
     * GET /api/route/driver-to-trip?tripId=xxx&driverLat=xx&driverLng=xx
     * Trả về 2 polyline:
     *   segment1: driver → pickup
     *   segment2: pickup → destination
     */
    @GetMapping("/driver-to-trip")
    public ApiResource<RouteResponse> getDriverRoute(
            @RequestHeader("Authorization") String bearer,
            @RequestParam String tripId,
            @RequestParam double driverLat,
            @RequestParam double driverLng) {

        RouteResponse response = routeService.getDriverRoute(tripId, driverLat, driverLng);
        return ApiResource.ok(response, "SUCCESS");
    }
}