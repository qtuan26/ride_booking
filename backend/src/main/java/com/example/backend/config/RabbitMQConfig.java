package com.example.backend.config;

import org.springframework.amqp.core.*;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMQConfig {

    public static final String RIDE_ASSIGNMENT_QUEUE = "ride-assignment-queue";
    public static final String RIDE_ASSIGNMENT_DLQ   = "ride-assignment-dlq"; // Dead letter

    @Bean
    public Queue rideAssignmentQueue() {
        return QueueBuilder.durable(RIDE_ASSIGNMENT_QUEUE)
                .withArgument("x-dead-letter-exchange", "")
                .withArgument("x-dead-letter-routing-key", RIDE_ASSIGNMENT_DLQ)
                .withArgument("x-message-ttl", 300_000) // 5 phút TTL tối đa
                .withArgument("x-max-priority", 10)     // Độ ưu tiên tối đa từ 1 đến 10
                .build();
    }

    @Bean
    public Queue rideAssignmentDlq() {
        return QueueBuilder.durable(RIDE_ASSIGNMENT_DLQ).build();
    }

    @Bean
    public MessageConverter jsonMessageConverter() {
        return new Jackson2JsonMessageConverter();
    }
}