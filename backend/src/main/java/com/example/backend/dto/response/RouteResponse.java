package com.example.backend.dto.response;



import lombok.*;
import java.util.List;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class RouteResponse {

    private Segment driverToPickup;    //  driver → điểm đón
    private Segment pickupToDestination; // điểm đón → điểm đến

    @Data
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    public static class Segment {
        private List<double[]> coordinates; // [[lat, lng], [lat, lng], ...]
        private double distanceKm;
        private int durationMinutes;
    }
}
