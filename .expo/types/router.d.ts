/* eslint-disable */
import * as Router from 'expo-router';

export * from 'expo-router';

declare module 'expo-router' {
  export namespace ExpoRouter {
    export interface __routes<T extends string = string> extends Record<string, unknown> {
      StaticRoutes: `/` | `/(tabs)` | `/(tabs)/` | `/(tabs)/history` | `/(tabs)/settings` | `/_sitemap` | `/history` | `/login` | `/onboarding` | `/payment-success` | `/privacy` | `/settings` | `/upgrade`;
      DynamicRoutes: `/result/${Router.SingleRoutePart<T>}`;
      DynamicRouteTemplate: `/result/[id]`;
    }
  }
}
