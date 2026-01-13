package main

import (
	"context"
	"log"
	"os"
	"os/signal"
	"syscall"

	"game-server/internal/server"
)

func main() {
	// Create context for graceful shutdown
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	// Handle shutdown signals
	go func() {
		sigCh := make(chan os.Signal, 1)
		signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)
		<-sigCh
		log.Println("Shutdown signal received")
		cancel()
	}()

	// Start game server
	gameServer, err := server.New()
	if err != nil {
		log.Fatal("Failed to create server:", err)
	}
	
	if err := gameServer.Start(ctx); err != nil {
		log.Fatal("Failed to start server:", err)
	}

	log.Println("Game server started successfully")
	<-ctx.Done()
	log.Println("Game server shutting down...")
}