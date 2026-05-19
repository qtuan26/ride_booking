package com.example.backend.service;

import com.example.backend.dto.request.AuthRequest;
import com.example.backend.dto.request.GoogleAuthRequest;
import com.example.backend.dto.request.RefreshTokenRequest;
import com.example.backend.dto.request.UserRequest;
import com.example.backend.dto.response.AuthResponse;
import com.example.backend.dto.response.RefreshTokenResponse;
import com.example.backend.dto.response.UserResponse;
import com.example.backend.model.User;

public interface AuthenticationService {
    AuthResponse login(AuthRequest authRequest);
    UserResponse register(UserRequest userRequest);
    //    ResetPasswordResponse resetPassword(ResetPasswordRequest request);
    void saveTokenToRedis(User user, String refresh_token);
    void logout(String token);
    RefreshTokenResponse refreshToken(RefreshTokenRequest token);
    UserResponse getMe(String userId);
    AuthResponse loginWithGoogle(GoogleAuthRequest request);
}
