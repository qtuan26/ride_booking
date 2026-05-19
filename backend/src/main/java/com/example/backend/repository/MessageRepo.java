package com.example.backend.repository;

import com.example.backend.model.Message;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface MessageRepo extends MongoRepository<Message, String> {
    List<Message> findByTripIdOrderBySentAtAsc(String tripId);
}
