package com.example.backend.dto.response;


import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class UserResponse {

    private String id;

    private String fullName;

    private String phoneNumber;

    private String email;

    private String role;

    private String avatarUrl;

    private Boolean isActive;

    private LocalDateTime createdAt;
}
