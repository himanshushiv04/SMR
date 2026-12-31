/*global QUnit*/

sap.ui.define([
	"invoice01_dev/controller/app_view.controller"
], function (Controller) {
	"use strict";

	QUnit.module("app_view Controller");

	QUnit.test("I should test the app_view controller", function (assert) {
		var oAppController = new Controller();
		oAppController.onInit();
		assert.ok(oAppController);
	});

});
