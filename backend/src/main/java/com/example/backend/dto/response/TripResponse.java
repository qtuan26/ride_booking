package com.example.backend.dto.response;

import lombok.*;

@Data
@Builder
public class TripResponse {
    private String tripId;
    private String status;
    private String message;
    private DriverInfo driver; // null when still SEARCHING

    @Data
    @Builder
    public static class DriverInfo {
        private String driverId;
        private String name;
        private double rating;
    }
}
