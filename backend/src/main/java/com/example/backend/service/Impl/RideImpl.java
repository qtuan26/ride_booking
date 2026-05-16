package com.example.backend.service.Impl;

import com.example.backend.enums.RideRequestStatus;
import com.example.backend.enums.TripStatus;
import com.example.backend.exception.ErrorCode;
import com.example.backend.exception.ErrorException;
import com.example.backend.model.Driver;
import com.example.backend.model.RideRequest;
import com.example.backend.model.Trip;
import com.example.backend.repository.DriverRepo;
import com.example.backend.repository.RideRequestRepo;
import com.example.backend.repository.TripRepo;
import com.example.backend.service.RideService;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@Slf4j
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RideImpl implements RideService {
    TripRepo tripRepo;
    DriverRepo driverRepo;
    RideRequestRepo rideRequestRepo;

    @Override
    public void acceptRide(String tripId, String driverId) {

        Trip trip = tripRepo.findById(tripId)
                .orElseThrow(() -> new ErrorException(ErrorCode.TRIP_NOT_FOUND));

        if (!trip.getStatus().equals(TripStatus.SEARCHING.name())) {
            throw new RuntimeException("Trip already accepted");
        }

        Driver driver = driverRepo.findById(driverId)
                .orElseThrow(() -> new RuntimeException("Driver not found"));

        if (driver.isBusy()) {
            throw new RuntimeException("Driver is busy");
        }

        // update trip
        trip.setDriverId(driverId);
        trip.setStatus(TripStatus.COMPLETED.name());

        tripRepo.save(trip);

        // update driver
        driver.setBusy(true);

        driverRepo.save(driver);

        // update ride request
        List<RideRequest> requests =
                rideRequestRepo.findByTripId(tripId);

        for (RideRequest request : requests) {

            if (request.getDriverId().equals(driverId)) {
                request.setStatus(RideRequestStatus.ACCEPTED.name());
            } else {
                request.setStatus(RideRequestStatus.REJECTED.name());
            }

            rideRequestRepo.save(request);
        }
    }
}
