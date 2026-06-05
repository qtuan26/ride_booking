package com.example.backend.controller;

import com.example.backend.dto.request.ApiResource;
import com.example.backend.dto.request.TripRequest;
import com.example.backend.dto.response.TripHistoryResponse;
import com.example.backend.dto.response.TripResponse;
import com.example.backend.security.JwtUtils;
import com.example.backend.service.TripService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("api/trips")
@RequiredArgsConstructor
public class TripController {

    private final TripService tripService;
    private final JwtUtils jwtUtils;

    /**
     * POST /api/trips/book
     * Customer đặt chuyến
     */
    @PostMapping("/book")
    public ApiResource<TripResponse> bookRide(
            @RequestHeader("Authorization") String bearer,
            @RequestBody TripRequest request) {

        String customerId = jwtUtils.getUserIdFromToken(bearer.substring(7));
        TripResponse response = tripService.bookRide(customerId, request);
        return ApiResource.ok(response, "SUCCESS");
    }

    /**
     * POST /api/trips/requests/{requestId}/accept
     * Tài xế chấp nhận chuyến
     */
    @PostMapping("/requests/{requestId}/accept")
    public ApiResource<TripResponse> accept(
            @RequestHeader("Authorization") String bearer,
            @PathVariable String requestId) {

        String driverUserId = jwtUtils.getUserIdFromToken(bearer.substring(7));
        TripResponse response = tripService.acceptRide(driverUserId, requestId);
        return ApiResource.ok(response, "SUCCESS");
    }

    /**
     * POST /api/trips/requests/{requestId}/reject
     * Tài xế từ chối chuyến
     */
    @PostMapping("/requests/{requestId}/reject")
    public ApiResource<TripResponse> reject(
            @RequestHeader("Authorization") String bearer,
            @PathVariable String requestId) {

        String driverUserId = jwtUtils.getUserIdFromToken(bearer.substring(7));
        TripResponse response = tripService.rejectRide(driverUserId, requestId);
        return ApiResource.ok(response, "SUCCESS");
    }
    @PostMapping("/{tripId}/complete")
    public ApiResource<TripResponse> complete(
            @RequestHeader("Authorization") String bearer,
            @PathVariable String tripId) {

        String driverUserId = jwtUtils.getUserIdFromToken(bearer.substring(7));
        TripResponse response = tripService.completeTrip(driverUserId, tripId);
        return ApiResource.ok(response, "SUCCESS");
    }
    @GetMapping("/active")
    public ApiResource<TripResponse> getActiveTrip(
            @RequestHeader("Authorization") String bearer) {
        String userId = jwtUtils.getUserIdFromToken(bearer.substring(7));
        String role   = jwtUtils.getRoleFromToken(bearer.substring(7));
        TripResponse response = tripService.getActiveTrip(userId, role);
        return ApiResource.ok(response, "SUCCESS");
    }
    @PostMapping("/{tripId}/cancel")
    public ApiResource<TripResponse> cancel(
            @RequestHeader("Authorization") String bearer,
            @PathVariable String tripId) {

        String customerId = jwtUtils.getUserIdFromToken(bearer.substring(7));
        TripResponse response = tripService.cancelTrip(customerId, tripId);
        return ApiResource.ok(response, "SUCCESS");
    }
    @GetMapping("/history")
    public ApiResource<List<TripHistoryResponse>> getDriverHistory(
            @RequestHeader("Authorization") String bearer) {

        String driverId = jwtUtils.getUserIdFromToken(bearer.substring(7));
        return ApiResource.ok(tripService.getDriverHistory(driverId), "SUCCESS");
    }
}
