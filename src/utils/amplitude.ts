import * as amplitude from "@amplitude/analytics-browser";

export const initAmplitude = () => {
  const apiKey = process.env.NEXT_PUBLIC_AMPLITUDE_API_KEY;
  if (!apiKey) return;

  // 유입 경로(identify, 한도 미포함)만 남기고 자동 수집은 끈다. 원격 설정(Autocapture)이 켜져 있으면 이 값을 덮어쓴다
  // autocapture를 false로 두면 유입 경로까지 꺼진다. 적지 않은 항목은 켜질 수 있어 모두 적는다
  amplitude.init(apiKey, {
    autocapture: {
      // 기본값은 이벤트 속성에도 utm을 붙인다. 사용자 속성으로만 보낸다
      attribution: { trackingMethod: "userProperty" },
      pageViews: false,
      sessions: false,
      formInteractions: false,
      fileDownloads: false,
      elementInteractions: false,
      frustrationInteractions: false,
      networkTracking: false,
      webVitals: false,
      performanceTracking: false,
      pageUrlEnrichment: false,
      engagedTimeTracking: false,
    },
  });
};

export const logEvent = (
  eventName: string,
  eventProperties?: Record<string, any>
) => {
  amplitude.track(eventName, eventProperties);
};

/** 사용자 속성을 identify 한 번으로 보낸다. identify는 월 이벤트 한도에 들어가지 않는다 (docs/rules/amplitude.md 3장) */
export const setUserProperties = (properties: Record<string, string | number | boolean>) => {
  const identify = new amplitude.Identify();
  for (const [name, value] of Object.entries(properties)) {
    identify.set(name, value);
  }
  amplitude.identify(identify);
};
