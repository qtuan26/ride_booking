package com.example.backend.dto.response;

import lombok.*;

@Data
@Builder
public class TripResponse {
    private String tripId;
    private String status;
    private String message;
    private String customerId;
    private DriverInfo driver; // null when still SEARCHING
    private String pickup;
    private String destination;
    private int price;
    private double distanceKm;
    private Integer etaMinutes;      // thời gian tài xế đến điểm đón
    private Double driverDistanceKm; //khoảng cách tài xế đến điểm đón

    @Data
    @Builder
    public static class DriverInfo {
        private String driverId;
        private String name;
        private double rating;
        private double lat;   // thêm: vị trí tài xế
        private double lng;
    }
}
