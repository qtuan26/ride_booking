package com.example.backend.service;

import com.example.backend.dto.request.TripRequest;
import com.example.backend.dto.response.TripHistoryResponse;
import com.example.backend.dto.response.TripResponse;
import com.example.backend.model.RideRequest;

import java.util.List;

public interface TripService {
    TripResponse bookRide(String customerId, TripRequest request);
    TripResponse acceptRide(String driverUserId, String requestId);
    TripResponse rejectRide(String driverUserId, String requestId);
    TripResponse completeTrip(String driverUserId, String tripId);
    void handleExpiredOrRejected(RideRequest failedRequest);
    TripResponse getActiveTrip(String userId, String role);
    TripResponse cancelTrip(String customerId, String tripId);
    List<TripHistoryResponse> getDriverHistory(String driverId);
}
