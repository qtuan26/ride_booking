package com.example.backend.dto.request;

import lombok.Data;

@Data
public class AcceptRideRequest {
    private String tripId;

    private String driverId;
}
