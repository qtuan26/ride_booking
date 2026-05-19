package com.example.backend.controller;

import com.example.backend.dto.request.*;
import com.example.backend.dto.response.AuthResponse;
import com.example.backend.dto.response.RefreshTokenResponse;
import com.example.backend.dto.response.UserResponse;
import com.example.backend.security.JwtUtils;
import com.example.backend.service.AuthenticationService;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("api/auth")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AuthController {
    AuthenticationService authenticationService;
    JwtUtils jwtUtils;


    @PostMapping("/login")
    public ApiResource<AuthResponse> login(@RequestBody AuthRequest authRequest){
        AuthResponse authResponse = authenticationService.login(authRequest);
        return ApiResource.ok(authResponse,"SUCCESS");
    }

    @PostMapping("/logout")
    public ApiResource<Void> logout(@RequestHeader("Authorization") String bearerToken){
        authenticationService.logout(bearerToken);
        return  ApiResource.ok(null,"SUCCESS");
    }

    @PostMapping("/register")
    public ApiResource<UserResponse> register(@RequestBody UserRequest userRequest){
        UserResponse userResponse = authenticationService.register(userRequest);
        return ApiResource.ok(userResponse,"SUCCESS");
    }

    @PostMapping("/refresh")
    public ApiResource<RefreshTokenResponse> refreshToken(@RequestBody RefreshTokenRequest request){
        RefreshTokenResponse refresh = authenticationService.refreshToken(request);
        return ApiResource.ok(refresh, "SUCCESS");
    }
    @GetMapping("/me")
    public ApiResource<UserResponse> getMe(
            @RequestHeader("Authorization") String bearer) {
        String userId = jwtUtils.getUserIdFromToken(bearer.substring(7));
        UserResponse response = authenticationService.getMe(userId);
        return ApiResource.ok(response, "SUCCESS");
    }
    @PostMapping("/google")
    public ApiResource<AuthResponse> loginWithGoogle(@RequestBody GoogleAuthRequest request) {
        AuthResponse response = authenticationService.loginWithGoogle(request);
        return ApiResource.ok(response, "SUCCESS");
    }
}
