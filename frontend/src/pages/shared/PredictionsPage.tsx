import { Sparkles } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { ForecastCard } from '../../components/charts/ForecastCard';

export function PredictionsPage() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0754C8]">
            <Sparkles className="w-3.5 h-3.5" />
            ML-Service Forecasting
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[#101828]">
            Energy Production &amp; Consumption Predictions
          </h1>
          <p className="text-sm text-[#64748B]">
            Powered by trained RandomForest models, Open-Meteo locality weather (temperature &amp;
            seasons), and historical approved time-series readings.
          </p>
        </div>
      </div>

      {user.role === 'PLATFORM_ADMIN' && (
        <ForecastCard
          title="Platform-Wide Production & Consumption Forecast"
          fetcher={api.getPlatformForecast}
        />
      )}

      {user.role === 'COMMUNITY_MANAGER' && (
        <ForecastCard
          title="Community Production & Consumption Forecast"
          fetcher={api.getCommunityForecast}
        />
      )}

      {user.role === 'MEMBER' && (
        <div className="space-y-6">
          <ForecastCard
            title="Personal Weather & Time-Series Forecast"
            fetcher={api.getPersonalForecast}
          />
          <ForecastCard
            title="Community Production & Consumption Forecast"
            fetcher={api.getCommunityForecast}
          />
        </div>
      )}
    </div>
  );
}
