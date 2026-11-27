// Package status reports whether the Sammie API is available.
package status

import "context"

// HealthResponse describes the running API.
type HealthResponse struct {
	Status  string `json:"status"`
	Service string `json:"service"`
}

// Health reports the status of this service.
//
//encore:api public method=GET path=/health
func Health(ctx context.Context) (*HealthResponse, error) {
	return &HealthResponse{Status: "ok", Service: "sammie-api"}, nil
}
