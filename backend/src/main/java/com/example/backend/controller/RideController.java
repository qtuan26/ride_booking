package com.example.backend.controller;

import com.example.backend.dto.request.AcceptRideRequest;
import com.example.backend.dto.request.ApiResource;
import com.example.backend.service.RideService;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("api/auth")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RideController {
    RideService rideService;
    @PostMapping("/accept")
    public ApiResource<Void> acceptRide(
            @RequestBody AcceptRideRequest request
    ) {

        rideService.acceptRide(
                request.getTripId(),
                request.getDriverId()
        );

        return ApiResource.ok(null, "Ride accepted");
    }
}
