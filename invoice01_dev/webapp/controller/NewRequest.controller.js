sap.ui.define([
    "sap/ui/core/mvc/Controller"
], function (Controller) {
    "use strict";

    return Controller.extend("invoice01_dev.controller.NewRequest", {
        onInit: function () {
            console.log("New Request");
        }
    });
});