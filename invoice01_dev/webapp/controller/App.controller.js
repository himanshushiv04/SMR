sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast"
], function (Controller, MessageToast) {
    "use strict";

    return Controller.extend("invoice01_dev.controller.App", {
        onInit: function () {
            // Initialize the router
            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.initialize();
            
            // Set the initial navigation item as selected
            var oSideNavigation = this.byId("sideNavigation");
            if (oSideNavigation) {
                var oNavigationList = oSideNavigation.getItem();
                if (oNavigationList && oNavigationList.setSelectedKey) {
                    oNavigationList.setSelectedKey("dashboard");
                }
            }
            
            // Make sure side navigation is expanded by default
            var oToolPage = this.byId("toolPage");
            if (oToolPage) {
                oToolPage.setSideExpanded(true);
            }

            this.getView().addStyleClass("sapUiSizeCompact");
        },

        onNavItemSelect: function(oEvent) {
            var oItem = oEvent.getParameter("item");
            var sKey = oItem.getKey();
            var oRouter = this.getOwnerComponent().getRouter();
            
            console.log("Navigation to route:", sKey);
            
            // Navigate based on the key
            switch (sKey) {
                case "dashboard":
                    oRouter.navTo("dashboard");
                    break;
                case "newRequest":
                    oRouter.navTo("newRequest");
                    break;
                default:
                    oRouter.navTo("dashboard");
            }
        },
        
        onSideNavButtonPress: function() {
            var oToolPage = this.byId("toolPage");
            var bSideExpanded = oToolPage.getSideExpanded();
            
            // Toggle the side navigation state
            oToolPage.setSideExpanded(!bSideExpanded);
        },

        onUserNamePress: function() {
            MessageToast.show("User profile options");
        },

        onHelpPress: function() {
            MessageToast.show("Help documentation");
        }
    });
});