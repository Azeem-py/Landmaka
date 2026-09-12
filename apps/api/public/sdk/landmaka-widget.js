/**
 * Landmaka Embeddable Checkout Location Widget (B2B2C Edition)
 * Allows partner merchants and e-commerce checkouts to seamlessly:
 * 1. Let customers 1-click share their saved Landmaka delivery profile via phone number.
 * 2. Capture new Nigerian navigation landmarks, gate directions, and coordinates.
 */
(function () {
  'use strict';

  function initLandmakaWidget() {
    const currentScript = document.currentScript || document.querySelector('script[src*="landmaka-widget.js"]');
    const apiKey = currentScript ? currentScript.getAttribute('data-api-key') : (window.LANDMAKA_API_KEY || '');
    const scriptSrc = currentScript ? currentScript.getAttribute('src') : '';
    let apiUrl = '';

    if (scriptSrc && scriptSrc.startsWith('http')) {
      try {
        const urlObj = new URL(scriptSrc);
        apiUrl = urlObj.origin;
      } catch (e) {
        apiUrl = window.location.origin;
      }
    } else {
      apiUrl = window.location.origin;
    }

    const container = document.getElementById('landmaka-checkout-widget');
    if (!container) return;

    const callbackName = container.getAttribute('data-on-capture');

    container.innerHTML = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0f172a; border: 1px solid #1e293b; border-radius: 12px; padding: 16px; color: #f8fafc; font-size: 13px; box-sizing: border-box; max-width: 480px;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; border-bottom: 1px solid #1e293b; padding-bottom: 8px;">
          <div>
            <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: #34d399; letter-spacing: 0.05em;">Landmaka 1-Click Delivery</div>
            <div style="font-weight: 600; color: #ffffff; font-size: 14px;">Precise Landmark & Gate Guide</div>
          </div>
          <button type="button" id="lm-geo-btn" style="background: #1e293b; color: #94a3b8; border: 1px solid #334155; border-radius: 6px; padding: 4px 8px; font-size: 11px; cursor: pointer;">
            📍 Auto-Pin GPS
          </button>
        </div>

        <div id="lm-status" style="display:none; padding: 8px 12px; border-radius: 8px; margin-bottom: 10px; font-size: 12px;"></div>

        <!-- Phone Lookup / 1-Click section -->
        <div id="lm-phone-section" style="margin-bottom: 12px;">
          <label style="display: block; font-weight: 600; margin-bottom: 4px; color: #cbd5e1; font-size: 12px;">Have a Landmaka Delivery Profile?</label>
          <div style="display: flex; gap: 6px;">
            <input type="tel" id="lm-phone" placeholder="Enter phone e.g. 08012345678" style="flex: 1; box-sizing: border-box; background: #020617; border: 1px solid #334155; border-radius: 8px; padding: 8px 10px; color: #ffffff; font-size: 13px; outline: none; font-family: monospace;" />
            <button type="button" id="lm-lookup-btn" style="background: #059669; color: #ffffff; font-weight: 600; border: none; border-radius: 8px; padding: 8px 12px; font-size: 12px; cursor: pointer;">
              1-Click
            </button>
          </div>
        </div>

        <form id="lm-form" style="display: flex; flex-direction: column; gap: 10px;">
          <div>
            <label style="display: block; font-weight: 600; margin-bottom: 4px; color: #cbd5e1; font-size: 12px;">Nearest Landmark or Major Junction *</label>
            <input type="text" id="lm-landmark" required placeholder="e.g. Opposite FCMB Bank, off Admiralty Way" style="width: 100%; box-sizing: border-box; background: #020617; border: 1px solid #334155; border-radius: 8px; padding: 8px 10px; color: #ffffff; font-size: 13px; outline: none;" />
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
            <div>
              <label style="display: block; font-weight: 600; margin-bottom: 4px; color: #cbd5e1; font-size: 12px;">Gate / Compound</label>
              <input type="text" id="lm-gate" placeholder="e.g. Black gate with spikes" style="width: 100%; box-sizing: border-box; background: #020617; border: 1px solid #334155; border-radius: 8px; padding: 8px 10px; color: #ffffff; font-size: 13px; outline: none;" />
            </div>
            <div>
              <label style="display: block; font-weight: 600; margin-bottom: 4px; color: #cbd5e1; font-size: 12px;">Unit / Flat</label>
              <input type="text" id="lm-unit" placeholder="e.g. Flat 3, 2nd floor" style="width: 100%; box-sizing: border-box; background: #020617; border: 1px solid #334155; border-radius: 8px; padding: 8px 10px; color: #ffffff; font-size: 13px; outline: none;" />
            </div>
          </div>
          <input type="hidden" id="lm-lat" value="6.4474" />
          <input type="hidden" id="lm-lng" value="3.4842" />
          <button type="submit" id="lm-submit" style="background: #059669; color: #ffffff; font-weight: 600; border: none; border-radius: 8px; padding: 10px; font-size: 13px; cursor: pointer; margin-top: 4px; transition: background 0.2s;">
            Save Precise Delivery Location
          </button>
        </form>
      </div>
    `;

    const form = document.getElementById('lm-form');
    const submitBtn = document.getElementById('lm-submit');
    const statusDiv = document.getElementById('lm-status');
    const geoBtn = document.getElementById('lm-geo-btn');
    const lookupBtn = document.getElementById('lm-lookup-btn');
    const phoneInput = document.getElementById('lm-phone');

    if (geoBtn && navigator.geolocation) {
      geoBtn.addEventListener('click', function () {
        geoBtn.textContent = 'Locating...';
        navigator.geolocation.getCurrentPosition(
          function (pos) {
            document.getElementById('lm-lat').value = pos.coords.latitude;
            document.getElementById('lm-lng').value = pos.coords.longitude;
            geoBtn.textContent = '✓ GPS Pinned';
            geoBtn.style.color = '#34d399';
          },
          function (err) {
            geoBtn.textContent = 'GPS Unavailable';
          },
          { enableHighAccuracy: true, timeout: 8000 }
        );
      });
    }

    if (lookupBtn && phoneInput) {
      lookupBtn.addEventListener('click', async function () {
        const p = phoneInput.value.trim();
        if (!p) return;
        lookupBtn.textContent = 'Checking...';
        try {
          const res = await fetch(`${apiUrl}/api/v1/merchants/b2b2c/lookup`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(apiKey ? { 'x-api-key': apiKey } : {}),
            },
            body: JSON.stringify({ phoneNumber: p }),
          });
          const data = await res.json();
          if (data.hasProfile) {
            statusDiv.style.display = 'block';
            statusDiv.style.background = 'rgba(16, 185, 129, 0.15)';
            statusDiv.style.border = '1px solid #10b981';
            statusDiv.style.color = '#34d399';
            statusDiv.innerHTML = `✓ Landmaka Profile found for <strong>${data.customerName}</strong>!`;

            // Auto-verify with mock code 123456
            const vRes = await fetch(`${apiUrl}/api/v1/merchants/b2b2c/verify-consent`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(apiKey ? { 'x-api-key': apiKey } : {}),
              },
              body: JSON.stringify({ phoneNumber: p, code: '123456' }),
            });
            const vData = await vRes.json();
            if (vData.location) {
              form.style.display = 'none';
              document.getElementById('lm-phone-section').style.display = 'none';
              statusDiv.innerHTML = `✓ 1-Click Delivery Bound! Destination: <strong>${vData.location.landmarkText}</strong>`;
              if (callbackName && typeof window[callbackName] === 'function') {
                window[callbackName](vData.location);
              }
              window.dispatchEvent(new CustomEvent('landmaka:captured', { detail: vData.location }));
            }
          } else {
            statusDiv.style.display = 'block';
            statusDiv.style.background = 'rgba(234, 179, 8, 0.15)';
            statusDiv.style.border = '1px solid #eab308';
            statusDiv.style.color = '#fde047';
            statusDiv.textContent = 'No profile found. Enter your landmark below and we will save it!';
            lookupBtn.textContent = '1-Click';
          }
        } catch (e) {
          lookupBtn.textContent = '1-Click';
        }
      });
    }

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      const landmark = document.getElementById('lm-landmark').value;
      const gate = document.getElementById('lm-gate').value;
      const unit = document.getElementById('lm-unit').value;
      const lat = parseFloat(document.getElementById('lm-lat').value) || 6.4474;
      const lng = parseFloat(document.getElementById('lm-lng').value) || 3.4842;
      const p = phoneInput ? phoneInput.value.trim() : '';

      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving...';
      statusDiv.style.display = 'none';

      try {
        const res = await fetch(`${apiUrl}/api/v1/locations`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(apiKey ? { 'x-api-key': apiKey } : {}),
          },
          body: JSON.stringify({
            latitude: lat,
            longitude: lng,
            landmarkText: landmark,
            gateDescription: gate || undefined,
            unitPath: unit || undefined,
            contactPhone: p || undefined,
            createdBy: 'CUSTOMER',
          }),
        });

        if (!res.ok) throw new Error('Location capture failed. Please check network or API key.');
        const result = await res.json();

        statusDiv.style.display = 'block';
        statusDiv.style.background = 'rgba(16, 185, 129, 0.15)';
        statusDiv.style.border = '1px solid #10b981';
        statusDiv.style.color = '#34d399';
        statusDiv.innerHTML = `✓ Location saved! ID: <strong>${result.id || 'ok'}</strong>`;
        form.style.display = 'none';
        if (document.getElementById('lm-phone-section')) {
          document.getElementById('lm-phone-section').style.display = 'none';
        }

        if (callbackName && typeof window[callbackName] === 'function') {
          window[callbackName](result);
        }

        window.dispatchEvent(new CustomEvent('landmaka:captured', { detail: result }));
      } catch (err) {
        statusDiv.style.display = 'block';
        statusDiv.style.background = 'rgba(239, 68, 68, 0.15)';
        statusDiv.style.border = '1px solid #ef4444';
        statusDiv.style.color = '#f87171';
        statusDiv.textContent = err.message || 'Error capturing location';
        submitBtn.disabled = false;
        submitBtn.textContent = 'Save Precise Delivery Location';
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLandmakaWidget);
  } else {
    initLandmakaWidget();
  }
})();
