package com.example.backend.service.Impl;

import com.example.backend.dto.response.RouteResponse;
import com.example.backend.exception.ErrorCode;
import com.example.backend.exception.ErrorException;
import com.example.backend.model.Trip;
import com.example.backend.repository.TripRepo;
import com.example.backend.service.RouteService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.ArrayList;
import java.util.List;

@Service
@Slf4j
@RequiredArgsConstructor
public class RouteImpl implements RouteService {

    private final TripRepo tripRepo;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    // OSRM public instance — hoặc tự host
    private static final String OSRM_BASE = "https://router.project-osrm.org/route/v1";

    @Override
    public RouteResponse getDriverRoute(String tripId, double driverLat, double driverLng) {
        Trip trip = tripRepo.findById(tripId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "Trip không tồn tại"));

        double pickupLat = trip.getPickup().getLocation().getY();
        double pickupLng = trip.getPickup().getLocation().getX();
        double destLat   = trip.getDestination().getLocation().getY();
        double destLng   = trip.getDestination().getLocation().getX();

        // Chọn profile theo loại xe
        String profile = "CAR".equals(trip.getVehicleType()) ? "driving" : "cycling";

        // Gọi 2 segment song song (tuần tự ở đây cho đơn giản)
        RouteResponse.Segment seg1 = fetchOsrmSegment(
                profile, driverLat, driverLng, pickupLat, pickupLng);

        RouteResponse.Segment seg2 = fetchOsrmSegment(
                profile, pickupLat, pickupLng, destLat, destLng);

        return RouteResponse.builder()
                .driverToPickup(seg1)
                .pickupToDestination(seg2)
                .build();
    }

    /**
     * Gọi OSRM và parse geometry thành danh sách [lat, lng]
     */
    private RouteResponse.Segment fetchOsrmSegment(
            String profile,
            double fromLat, double fromLng,
            double toLat,   double toLng) {

        String url = String.format(
                "%s/%s/%f,%f;%f,%f?overview=full&geometries=geojson",
                OSRM_BASE, profile,
                fromLng, fromLat,   // OSRM nhận lng,lat
                toLng,   toLat
        );

        try {
            String json = restTemplate.getForObject(url, String.class);
            JsonNode root = objectMapper.readTree(json);
            JsonNode route = root.path("routes").get(0);

            if (route == null || route.isMissingNode()) {
                log.warn("OSRM trả về không có route: {}", url);
                return emptySegment();
            }

            double distanceM  = route.path("distance").asDouble();
            double durationS  = route.path("duration").asDouble();
            double distanceKm = Math.round(distanceM / 100.0) / 10.0; // 1 decimal

            // Tốc độ thực tế VN thay vì dùng duration OSRM
            double avgSpeed     = profile.equals("driving") ? 28.0 : 22.0;
            int durationMinutes = (int) Math.max(1, Math.ceil(distanceKm / avgSpeed * 60));

            // Parse coordinates GeoJSON: [[lng, lat], ...]
            JsonNode coords = route.path("geometry").path("coordinates");
            List<double[]> points = new ArrayList<>();
            for (JsonNode c : coords) {
                double lng = c.get(0).asDouble();
                double lat = c.get(1).asDouble();
                points.add(new double[]{lat, lng}); // đổi sang [lat, lng] cho Leaflet
            }

            return RouteResponse.Segment.builder()
                    .coordinates(points)
                    .distanceKm(distanceKm)
                    .durationMinutes(durationMinutes)
                    .build();

        } catch (Exception e) {
            log.error("Lỗi gọi OSRM: {}", e.getMessage());
            return emptySegment();
        }
    }

    private RouteResponse.Segment emptySegment() {
        return RouteResponse.Segment.builder()
                .coordinates(List.of())
                .distanceKm(0)
                .durationMinutes(0)
                .build();
    }
}