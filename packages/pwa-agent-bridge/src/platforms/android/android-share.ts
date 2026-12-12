export interface AndroidShareParamNames {
  title: string;
  text: string;
  url: string;
}

export const DEFAULT_ANDROID_SHARE_PARAMS: AndroidShareParamNames = {
  title: 'qozara_share_title',
  text: 'qozara_share_text',
  url: 'qozara_share_url',
};

export function extractAndroidShareText(
  searchParams: URLSearchParams,
  paramNames: Partial<AndroidShareParamNames> = {}
): string | null {
  const titleParam = paramNames.title ?? DEFAULT_ANDROID_SHARE_PARAMS.title;
  const textParam = paramNames.text ?? DEFAULT_ANDROID_SHARE_PARAMS.text;
  const urlParam = paramNames.url ?? DEFAULT_ANDROID_SHARE_PARAMS.url;

  const sharedParts = [
    searchParams.get(textParam),
    searchParams.get(urlParam),
    searchParams.get(titleParam),
  ].filter((v): v is string => Boolean(v && v.trim()));

  return sharedParts.length > 0 ? sharedParts.join('\n') : null;
}
