package com.example.backend.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.*;
import lombok.experimental.FieldDefaults;

@Getter
@AllArgsConstructor
@NoArgsConstructor
@Builder
@FieldDefaults(level = AccessLevel.PRIVATE)
public class UserRequest {
    @NotBlank(message = "Email không được để trống")
    @Email
    String email;
    @NotBlank(message = "Mật khẩu không được để trống")
    String password;
    @NotBlank(message = "Họ tên không được để trống")
    String fullName;
    @NotBlank(message = "Mật khẩu không được để trống")
    String phoneNumber;

}
