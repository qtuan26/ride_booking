package com.example.backend.repository;

import com.example.backend.model.Driver;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface DriverRepo extends MongoRepository<Driver,String> {
    Optional<Driver> findById(String id);
}
