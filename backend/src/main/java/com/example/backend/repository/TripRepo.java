package com.example.backend.repository;

import com.example.backend.model.Trip;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TripRepo extends MongoRepository<Trip, String> {
    List<Trip> findByStatus(String status);
    // Kiểm tra customer đang có chuyến chưa hoàn thành
    Optional<Trip> findFirstByCustomerIdAndStatusIn(String customerId, List<String> statuses);

    // Lấy chuyến hiện tại của driver
    Optional<Trip> findFirstByDriverIdAndStatusIn(String driverId, List<String> statuses);

    List<Trip> findByCustomerIdAndStatus(String customerId, String status);
    List<Trip> findByStatusOrderByCreatedAtAsc(String status);
    List<Trip> findByDriverIdAndStatusOrderByCreatedAtDesc(String driverId, String status);
}
