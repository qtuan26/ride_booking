package com.example.backend.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

// DriverStatusResponse.java
@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class DriverStatusResponse {
    private String id;
    private boolean isOnline;
    private boolean isBusy;
    private double rating;
    private int totalTrips;
    private Double currentLat;
    private Double currentLng;
}
