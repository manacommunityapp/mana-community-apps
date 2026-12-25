import { apiClient } from './apiClient';

export interface IoTSensor {
  id: number;
  sensorName: string;
  sensorType: string;
  location: string;
  unit?: string;
  lastReading?: number;
  lastReadingAt?: string;
}

export interface SensorAnomaly {
  id: number;
  sensorId: number;
  eventType: string;
  severity: string;
  description?: string;
  detectedAt: string;
  sensorName?: string;
  location?: string;
}

export const iotService = {
  async getPublicSensors(communityId: number): Promise<IoTSensor[]> {
    const res = await apiClient.get(`/iot/sensors`, { params: { communityId } });
    return Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
  },

  async getActiveAnomalies(communityId: number): Promise<SensorAnomaly[]> {
    const res = await apiClient.get(`/iot/anomalies`, { params: { communityId } });
    return Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
  },

  async resolveAnomaly(anomalyId: number): Promise<SensorAnomaly> {
    const res = await apiClient.post(`/iot/anomalies/${anomalyId}/resolve`, {});
    return res.data?.data ?? res.data;
  },
};
