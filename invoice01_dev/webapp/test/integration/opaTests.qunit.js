/* global QUnit */
QUnit.config.autostart = false;

sap.ui.require(["invoice01_dev/test/integration/AllJourneys"
], function () {
	QUnit.start();
});
