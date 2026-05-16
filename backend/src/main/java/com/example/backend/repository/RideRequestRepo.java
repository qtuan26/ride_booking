package com.example.backend.repository;

import com.example.backend.model.RideRequest;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;


import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface RideRequestRepo extends MongoRepository<RideRequest, String> {
    Optional<RideRequest> findByTripIdAndStatus(String tripId, String status);
    List<RideRequest> findByStatusAndExpiredAtBefore(String status, LocalDateTime time);
    List<RideRequest> findByDriverIdAndStatus(String driverId, String status);
    List<RideRequest> findByTripId(String tripId);
}
