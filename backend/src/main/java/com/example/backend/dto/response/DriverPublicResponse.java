package com.example.backend.dto.response;

import lombok.*;

@Data
@Builder
public class DriverPublicResponse {
    private String driverId;
    private double rating;
    private String name;
    private int totalTrips;
    // Vehicle
    private String vehicleType;
    private String vehicleModel;
    private String plateNumber;
}