'use strict';
// Simulate an older client's full playlist only in the legacy playback tests.
// The guest uses the production picker throughout the mixed-version room test.
module.exports = async page => {
  await page.route(/^http:\/\/127\.0\.0\.1:\d+\/assets\/concert-catalog\.js(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({response, body: await response.text() + '\nwindow.concertCatalog.isSelectable = () => true;'});
  });
};
