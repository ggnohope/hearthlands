package com.hearthlands.lobby;

/** One player's live socket. send() is safe to call from any thread and drops messages once closed. */
public interface Connection {
    void send(String text);

    boolean isOpen();

    void close();
}
