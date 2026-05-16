package com.example.backend.model;



import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;

import java.time.LocalDateTime;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Document(collection = "users")
public class User {

    @Id
    private String id;

    @Field("phoneNumber")
    private String phoneNumber;

    @Field("email")
    private String email;

    @Field("password")
    private String password;

    @Field("fullName")
    private String fullName;

    @Field("role")
    private String role;

    @Field("avatarUrl")
    private String avatarUrl;

    @Field("isActive")
    private Boolean isActive;

    @Field("createdAt")
    private LocalDateTime createdAt;
}
