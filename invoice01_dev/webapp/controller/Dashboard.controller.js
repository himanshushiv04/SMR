sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/BusyDialog",
    "invoice01_dev/service/WorkflowService"
], function (Controller, MessageToast, JSONModel, MessageBox, BusyDialog, WorkflowService) {
    "use strict";

    return Controller.extend("invoice01_dev.controller.Dashboard", {


        onInit: function () {
            // Initialize Busy Dialog
            this._oBusyDialog = new BusyDialog({
                // text: "Loading.."
            });
            

            // Initialize WorkflowService
            try {
                this._oWorkflowService = new WorkflowService();
            } catch (e) {
                MessageBox.error("Failed to load WorkflowService: " + e.message);
                return;
            }

            // Initialize status model with default values
            const oStatusModel = new JSONModel({
                statusCounts: {
                    total: 0,
                    open: 0,
                    amended: 0,
                    posted: 0,
                    parked: 0,
                    cancelled: 0,
                    awaitPO: 0
                }
            });
            this.getView().setModel(oStatusModel, "status");

            // Call dashboard API when user comes on dashboard
            this._loadDashboardData();

            var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
            oRouter.getRoute("dashboard").attachPatternMatched(this._onDashboardRouteMatched, this);
        },

        _columnFilters: {},

        _columnFilters: {},

// Add this new method for column filtering
onColumnFilter: function(oEvent) {
    var oInput = oEvent.getSource();
    var sValue = oEvent.getParameter("newValue");
    var sFilterProperty = oInput.data("filterProperty");
    
    // Store the filter value
    if (sValue) {
        this._columnFilters[sFilterProperty] = sValue;
    } else {
        delete this._columnFilters[sFilterProperty];
    }
    
    // Apply all column filters
    this._applyColumnFilters();
},

// New method to apply all column filters together
_applyColumnFilters: function() {
    var oTable = this.byId("requestsTable");
    var oBinding = oTable.getBinding("items");
    
    if (!oBinding) {
        return;
    }
    
    var aFilters = [];
    
    // Create filters for each column that has a value
    for (var sProperty in this._columnFilters) {
        if (this._columnFilters.hasOwnProperty(sProperty)) {
            var sValue = this._columnFilters[sProperty];
            var oFilter = new sap.ui.model.Filter(
                sProperty, 
                sap.ui.model.FilterOperator.Contains, 
                sValue
            );
            aFilters.push(oFilter);
        }
    }
    
    // Combine all filters with AND logic
    var oCombinedFilter = null;
    if (aFilters.length > 0) {
        oCombinedFilter = new sap.ui.model.Filter({
            filters: aFilters,
            and: true
        });
    }
    
    // Apply the combined filter
    oBinding.filter(oCombinedFilter ? [oCombinedFilter] : []);
},



        _onDashboardRouteMatched: function () {
            this._loadDashboardData();
        },


        _loadDashboardData: function () {
            var that = this;

            this._oBusyDialog.open();   // Show loader immediately

            // Wait 3 seconds BEFORE calling API
            setTimeout(function () {

                that._oWorkflowService.getDashboardData()
                    .then(function (oData) {
                        that._bindDashboardData(oData);
                    })
                    .catch(function (error) {
                        MessageBox.error("Failed to load dashboard data: " + error);
                    })
                    .finally(function () {
                        that._oBusyDialog.close();
                    });

            }, 4000);  // 4 seconds delay
        },

        // ==============================
        // Bind API Data to UI (Dynamic)
        // ==============================
        _bindDashboardData: function (oData) {
            if (!oData || !oData.value) {
                MessageBox.warning("No data returned from API");
                return;
            }

            // Extract the array from the OData response
            const ApiData = oData.value;
            console.log(ApiData)
            // Map API data to dashboard format
            const aInvoices = ApiData.map(item => ({
                instanceId: item.InstanceId || "NA",
                invoiceNumber: item.documentNumber || "NA",
                vendorName: item.senderName || "NA",
                poReference: item.purchaseOrderNumber || "NA",
                invoiceAmount: String(item.grossAmount) || "",
                currency: item.currencyCode || "NA",
                sapInvoice: item.sapInvoice || "NA",
                sapFiscalYear: item.sapFiscalYear || "NA",
                status: item.invoiceStatus || "NA",
                uploadedDate: new Date(item.DateUploaded).toISOString().split("T")[0] || "NA",
                sortUploadedDate: item.DateUploaded || "NA",
                date: item.documentDate || "NA",

            }));
            // Sort by DATE + TIME
            aInvoices.sort(function (a, b) {
                return new Date(b.sortUploadedDate) - new Date(a.sortUploadedDate);
            });


            // Calculate dynamic counts for tiles
            const getCount = (status) => aInvoices.filter(inv => inv.status === status).length;

            const oStatusCounts = {
                total: aInvoices.length,
                open: getCount("Open"),
                amended: getCount("Amended"),
                posted: getCount("Posted"),
                parked: getCount("Parked"),
                cancelled: getCount("Rejected") + getCount("Cancelled"),
                awaitPO: getCount("Await PO")
            };

            // Update status model
            const oStatusModel = this.getView().getModel("status");
            oStatusModel.setProperty("/statusCounts", oStatusCounts);

            // Bind table data
            const oInvoicesModel = new JSONModel({ invoices: aInvoices });
            this.getView().setModel(oInvoicesModel, "activeRequests");

            console.log("Status Counts:", oStatusCounts);
            MessageToast.show(`${aInvoices.length} invoices loaded successfully`);
        },

        // ==============================
        // Action Menu (Amend / Reject)
        // ==============================
        onActionMenuPress: function (oEvent) {
            var oButton = oEvent.getSource();
            var instanceId = oButton.data("instanceId");

            // Get the status from the button's binding context
            var oBindingContext = oButton.getBindingContext("activeRequests");
            var sStatus = oBindingContext.getProperty("status");

            // Check if status is "Open"
            if (sStatus !== "Open") {
                MessageBox.warning("Actions are only allowed for invoices with 'Open' status.");
                return;
            }


            // Create ActionSheet if not already created
            if (!this._actionSheet) {
                this._actionSheet = new sap.m.ActionSheet({
                    title: "Actions",
                    showCancelButton: true,
                    buttons: []
                });
                this.getView().addDependent(this._actionSheet);
            }

            // Remove old buttons
            this._actionSheet.removeAllButtons();

            // Add Amend button
            this._actionSheet.addButton(new sap.m.Button({
                text: "Amend",
                icon: "sap-icon://edit",
                press: function () {
                    var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
                    oRouter.navTo("amend", {
                        invoiceId: instanceId
                    });
                }.bind(this)
            }));



            // Open the ActionSheet by the clicked button
            this._actionSheet.openBy(oButton);
        },

        // ==============================
        // Filter by Status (Tile Click)
        // ==============================
        onFilterByStatus: function (oEvent) {
            var oTile = oEvent.getSource();
            var sStatus = oTile.data("status");
            var oTable = this.byId("requestsTable");
            var oBinding = oTable.getBinding("items");

            if (!oBinding) {
                return;
            }

            // Clear existing filters first
            oBinding.filter([]);

            // If "Total Invoices Scanned" is clicked, show all (no filter)
            if (sStatus === "Total Invoices Scanned") {
                MessageToast.show("Showing all invoices");
                return;
            }

            var aFilters = [];

            // Handle Rejected/Cancelled tile - filter for both statuses
            if (sStatus === "Cancelled") {
                var oRejectedFilter = new sap.ui.model.Filter("status", sap.ui.model.FilterOperator.EQ, "Rejected");
                var oCancelledFilter = new sap.ui.model.Filter("status", sap.ui.model.FilterOperator.EQ, "Cancelled");

                var oCombinedFilter = new sap.ui.model.Filter({
                    filters: [oRejectedFilter, oCancelledFilter],
                    and: false // OR condition
                });
                aFilters.push(oCombinedFilter);
                oBinding.filter(aFilters);
                MessageToast.show("Filtered by: Rejected / Cancelled");
                return;
            }

            // Apply filter based on status for other tiles
            // Map display names to actual status values
            var statusMapping = {
                "Open": "Open",
                "Amended": "Amended",
                "SI Posted": "Posted",
                "SI Parked": "Parked",
                "Rejected": "Rejected",
                "Cancelled": "Cancelled",
                "Await PO": "Await PO"
            };

            var actualStatus = statusMapping[sStatus] || sStatus;

            var oFilter = new sap.ui.model.Filter("status", sap.ui.model.FilterOperator.EQ, actualStatus);
            aFilters.push(oFilter);
            oBinding.filter(aFilters);

            MessageToast.show("Filtered by: " + sStatus);
        },


        // ==============================
        // Search / Filter / Table logic
        // ==============================
        onSearch: function (oEvent) {
            var sQuery = oEvent.getParameter("query") || oEvent.getParameter("newValue");
            var oTable = this.byId("requestsTable");
            var oBinding = oTable.getBinding("items");

            if (oBinding) {
                var aFilters = [];
                if (sQuery && sQuery.length > 0) {
                    var oFilter1 = new sap.ui.model.Filter("invoiceNumber", sap.ui.model.FilterOperator.Contains, sQuery);
                    var oFilter2 = new sap.ui.model.Filter("poReference", sap.ui.model.FilterOperator.Contains, sQuery);
                    var oFilter3 = new sap.ui.model.Filter("date", sap.ui.model.FilterOperator.Contains, sQuery);
                    var oFilter4 = new sap.ui.model.Filter("vendorName", sap.ui.model.FilterOperator.Contains, sQuery);
                    var oFilter5 = new sap.ui.model.Filter("status", sap.ui.model.FilterOperator.Contains, sQuery);
                    var oFilter6 = new sap.ui.model.Filter("sapInvoice", sap.ui.model.FilterOperator.Contains, sQuery);
                    var oFilter7 = new sap.ui.model.Filter("sapFiscalYear", sap.ui.model.FilterOperator.Contains, sQuery);
                    var oFilter8 = new sap.ui.model.Filter("uploadedDate", sap.ui.model.FilterOperator.Contains, sQuery);
                    var oFilter9 = new sap.ui.model.Filter("invoiceAmount", sap.ui.model.FilterOperator.Contains, sQuery);
                    var oCombinedFilter = new sap.ui.model.Filter({
                        filters: [
                            oFilter1,
                            oFilter2,
                            oFilter3,
                            oFilter4,
                            oFilter5,
                            oFilter6,
                            oFilter7,
                            oFilter8,
                            oFilter9
                        ],
                        and: false
                    });
                    aFilters.push(oCombinedFilter);
                }
                oBinding.filter(aFilters);
            }
        },

      clearFilters: function() {
    var oTable = this.byId("requestsTable");
    var oBinding = oTable.getBinding("items");
    
    if (oBinding) {
        oBinding.filter([]);
    }
    
    // Clear the global search field
    var oSearchField = this.byId("searchField");
    if (oSearchField) {
        oSearchField.setValue("");
    }
    
    // Clear all column filter inputs
    this._columnFilters = {};
    var aColumnFilterIds = [
        "filterInvoiceNumber",
        "filterVendorName", 
        "filterPORef",
        "filterAmount",
        "filterSapInvoice",
        "filterSapFiscalYear",
        "filterStatus",
        "filterUploadedDate",
        "filterDate"
    ];
    
    aColumnFilterIds.forEach(function(sId) {
        var oInput = this.byId(sId);
        if (oInput) {
            oInput.setValue("");
        }
    }.bind(this));
    
    MessageToast.show("All filters cleared");
},

        onRefreshData: function () {
            MessageToast.show("Refreshing live data...");
            this._loadDashboardData();
        },


        onViewPDF: function (oEvent) {
            var oLink = oEvent.getSource();
            var sPdfUrl = oLink.getCustomData()[0].getValue();
            var sInvoiceNumber = oLink.getCustomData()[1].getValue();

            if (sPdfUrl && sPdfUrl !== "#") {
                MessageToast.show("Opening PDF for invoice: " + sInvoiceNumber);
                window.open(sPdfUrl, "_blank");
            } else {
                MessageToast.show("PDF not available for invoice: " + sInvoiceNumber);
            }
        },

        onExit: function () {
            if (this._oBusyDialog) {
                this._oBusyDialog.destroy();
            }
            if (this._actionSheet) {
                this._actionSheet.destroy();
            }

        }
    });
});