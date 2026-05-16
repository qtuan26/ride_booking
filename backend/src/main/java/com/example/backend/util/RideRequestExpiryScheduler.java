package com.example.backend.util;

import com.example.backend.enums.RideRequestStatus;
import com.example.backend.model.RideRequest;
import com.example.backend.repository.RideRequestRepo;
import com.example.backend.service.TripService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

@Component
@Slf4j
@RequiredArgsConstructor
public class RideRequestExpiryScheduler {

    private final RideRequestRepo rideRequestRepo;
    private final TripService tripService;   // concrete class for handleExpiredOrRejected

    // Runs every 30 seconds
    @Scheduled(fixedDelay = 30_000)
    public void expireStaleRequests() {
        List<RideRequest> expired = rideRequestRepo.findByStatusAndExpiredAtBefore(
                RideRequestStatus.PENDING.name(),
                LocalDateTime.now()
        );

        for (RideRequest request : expired) {
            log.info("Expiring ride request {} for trip {}", request.getId(), request.getTripId());
            request.setStatus(RideRequestStatus.EXPIRED.name());
            rideRequestRepo.save(request);
            tripService.handleExpiredOrRejected(request);
        }
    }
}