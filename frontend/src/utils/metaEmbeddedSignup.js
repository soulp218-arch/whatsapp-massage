/**
 * Launches Meta's official 1-Click Embedded Signup (Facebook Login for Business) popup.
 * Captures both the OAuth `code` and the `WA_EMBEDDED_SIGNUP` session info (`phone_number_id`, `waba_id`).
 */
export function launchMetaEmbeddedSignup({ appId, configId }) {
  return new Promise((resolve, reject) => {
    if (!appId || !configId) {
      reject(new Error('Meta App ID and Embedded Signup Config ID are required.'));
      return;
    }

    let capturedPhoneNumberId = null;
    let capturedWabaId = null;

    const messageHandler = (event) => {
      if (
        event.origin !== 'https://www.facebook.com' &&
        event.origin !== 'https://web.facebook.com'
      ) {
        return;
      }
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (data?.type === 'WA_EMBEDDED_SIGNUP' && data?.event === 'FINISH') {
          capturedPhoneNumberId = data.data?.phone_number_id || null;
          capturedWabaId = data.data?.waba_id || null;
        }
      } catch {
        // Ignore non-JSON postMessage events
      }
    };

    window.addEventListener('message', messageHandler);

    const openLoginPopup = () => {
      window.FB.init({
        appId,
        autoLogAppEvents: true,
        xfbml: true,
        version: 'v21.0',
      });

      window.FB.login(
        (response) => {
          window.removeEventListener('message', messageHandler);
          if (response?.authResponse?.code) {
            resolve({
              code: response.authResponse.code,
              phone_number_id: capturedPhoneNumberId,
              waba_id: capturedWabaId,
            });
          } else {
            reject(new Error('Meta WhatsApp signup was cancelled or did not return an authorization code.'));
          }
        },
        {
          config_id: configId,
          response_type: 'code',
          override_default_response_type: true,
          extras: {
            setup: {},
            featureType: '',
            sessionInfoVersion: '2',
          },
        }
      );
    };

    if (window.FB) {
      openLoginPopup();
      return;
    }

    window.fbAsyncInit = openLoginPopup;

    if (!document.getElementById('facebook-jssdk')) {
      const script = document.createElement('script');
      script.id = 'facebook-jssdk';
      script.src = 'https://connect.facebook.net/en_US/sdk.js';
      script.async = true;
      script.defer = true;
      script.onerror = () => {
        window.removeEventListener('message', messageHandler);
        reject(new Error('Could not load Facebook SDK. Check your internet connection or ad-blocker.'));
      };
      document.body.appendChild(script);
    }
  });
}
