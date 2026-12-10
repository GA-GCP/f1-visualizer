package com.elysianarts.f1.visualizer.user.exception;

import java.io.Serial;

public class UserNotFoundException extends RuntimeException {

    @Serial private static final long serialVersionUID = 1L;

    public UserNotFoundException(String authSubId) {
        super("User profile not found for Auth ID: " + authSubId);
    }
}
