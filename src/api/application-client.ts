import { ApiClient } from './api-client';
import {
  aboutSchema,
  chaosEngineSchema,
  featureFlagsSchema,
  healthSchema,
  restoredBaseStateSchema,
  type FeatureFlags,
} from './schemas/application';
import { SYNTHETIC_TRAFFIC_HEADER, SYNTHETIC_VERIFIED_HEADER } from './synthetic-traffic';

export interface SyntheticTrafficProbe {
  readonly status: number;
  /** How the application classified the request; undefined means ordinary user traffic. */
  readonly traffic: string | undefined;
  readonly verified: boolean;
}

/** The application as a whole: health, version, runtime switches and the base data. */
export class ApplicationClient extends ApiClient {
  getHealth() {
    return this.sendForData('GET', '/api/v1/healthcheck', healthSchema);
  }

  getAbout() {
    return this.sendForData('GET', '/api/v1/about', aboutSchema);
  }

  async getFeatureFlags(): Promise<FeatureFlags> {
    const { flags } = await this.sendForData('GET', '/api/v1/feature-flags', featureFlagsSchema);
    return flags;
  }

  getChaosEngine() {
    return this.sendForData('GET', '/api/v1/chaos-engine', chaosEngineSchema);
  }

  /** Calls an endpoint behind the API rate limiter and reports how the request was classified. */
  async probeSyntheticTraffic(): Promise<SyntheticTrafficProbe> {
    const response = await this.send('GET', '/api/v1/feature-flags');
    return {
      status: response.status,
      traffic: response.headers[SYNTHETIC_TRAFFIC_HEADER],
      verified: response.headers[SYNTHETIC_VERIFIED_HEADER] === 'true',
    };
  }

  /** Switches the Chaos Engine off. Unlike restoring the base state, this takes effect at once. */
  resetChaosEngine() {
    return this.sendForData('POST', '/api/v1/chaos-engine/reset', chaosEngineSchema);
  }

  /** Restores every user's data, the feature flags and the Chaos Engine. Never while tests run. */
  restoreBaseState() {
    return this.sendForData('POST', '/api/debug/database/restore-base', restoredBaseStateSchema);
  }
}
