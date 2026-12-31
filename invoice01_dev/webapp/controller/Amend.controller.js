sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/core/BusyIndicator",
    "invoice01_dev/service/WorkflowService",
    "sap/ui/core/Fragment"
], function (Controller, JSONModel, MessageToast, MessageBox, BusyIndicator, WorkflowService, Fragment) {
    "use strict";

    return Controller.extend("invoice01_dev.controller.Amend", {

        onInit: function () {
            var oInvoiceModel = new JSONModel({
                invoice: {
                    vendorName: "",
                    vendorTIN: "",
                    vendorAddress: "",
                    invoiceNumber: "",
                    invoiceDate: "",
                    purchaseOrderPONumber: "",
                    currencyCode: "",
                    paymentTerms: "",
                    companyName: "",
                    companyTIN: "",
                    companyCode: "",
                    companyAddress: "",
                    grossAmountSAP: "",
                    grossAmount: "",
                    netAmount: "",
                    taxAmount: "",
                    taxRate: "",
                    taxType: "",
                    taxDescription: "",
                    vendorID: "",
                    discount: "",
                    lineItems: [
                        {
                            lineNumber: 1,
                            description: "",
                            materialNumber: "",
                            unitOfMeasure: "",
                            quantity: "",
                            unitPrice: "",
                            amount: ""
                        }
                    ]
                }
            });
            this.getView().setModel(oInvoiceModel);

            try {
                this._oWorkflowService = new WorkflowService();
            } catch (e) {
                MessageBox.error("Failed to load WorkflowService: " + e.message);
                return;
            }

            // Route
            var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
            oRouter.getRoute("amend").attachPatternMatched(this._onRouteMatched, this);

            // Rejection Model
            var oRejectModel = new JSONModel({
                rejectionReasons: {
                    companyName: { selected: false, comment: "" },
                    companyTIN: { selected: false, comment: "" },
                    companyAddress: { selected: false, comment: "" },
                    invoiceDate: { selected: false, comment: "" },
                    description: { selected: false, comment: "" },
                    vatAmount: { selected: false, comment: "" },
                    duplicateCopy: { selected: false, comment: "Please resubmit the original copy of the invoice" },
                    noTotalExtendedPrice: { selected: false, comment: "" },
                    noTotalInvoiceAmount: { selected: false, comment: "" },
                    discrepancy: { selected: false, comment: "" },
                    invoiceNumber: { selected: false, comment: "" },
                    companyCode: { comment: "" },
                    vendorCode: { comment: "" },
                    sINumber: { comment: "" },
                    headquartersLocation: { comment: "3rd floor Bldg. B SM Retail Inc. Headquarters Sunrise Drive corner Bayshore Avenue, MOA Complex, Pasay City" },
                    contactPersonName: { comment: "Nila O. Caandoy or Karen Lee D. Lomibao." }
                }
            });
            this.getView().setModel(oRejectModel, "reject");

            // Bind event handlers to ensure correct 'this' context
            this.onAwaitPO = this.onAwaitPO.bind(this);
            this.onCancel = this.onCancel.bind(this);
        },

        // Add this method to reset the rejection model
        _resetRejectModel: function () {
            var oRejectModel = this.getView().getModel("reject");
            oRejectModel.setProperty("/rejectionReasons", {
                companyName: { selected: false, comment: "" },
                companyTIN: { selected: false, comment: "" },
                companyAddress: { selected: false, comment: "" },
                invoiceDate: { selected: false, comment: "" },
                description: { selected: false, comment: "" },
                vatAmount: { selected: false, comment: "" },
                duplicateCopy: { selected: false, comment: "Please resubmit the original copy of the invoice" },
                noTotalExtendedPrice: { selected: false, comment: "" },
                noTotalInvoiceAmount: { selected: false, comment: "" },
                discrepancy: { selected: false, comment: "" },
                invoiceNumber: { selected: false, comment: "" },
                companyCode: { comment: "" },
                vendorCode: { comment: "" },
                sINumber: { comment: "" },
                headquartersLocation: { comment: "3rd floor Bldg. B SM Retail Inc. Headquarters Sunrise Drive corner Bayshore Avenue, MOA Complex, Pasay City" },
                contactPersonName: { comment: "Nila O. Caandoy or Karen Lee D. Lomibao." }
            });
        },

        // Rest of the controller code remains unchanged
        _onRouteMatched: function (oEvent) {
            var oArguments = oEvent.getParameter("arguments");
            this._sInstanceId = oArguments.invoiceId;

            // Reset rejection model when loading a new invoice
            this._resetRejectModel();

            if (this._sInstanceId) {
                this._fetchInvoiceData(this._sInstanceId);
            } else {
                MessageBox.error("No workflow instance ID found in URL");
            }
        },

        _setConfidentialColor: function (eleId, confidenceNo) {
            var oInput = this.byId(eleId);

            if (oInput) {
                // Remove all existing border classes first
                oInput.removeStyleClass("borderGreen");
                oInput.removeStyleClass("borderYellow");
                oInput.removeStyleClass("borderRed");

                // Add appropriate border class based on confidence
                if (Number(confidenceNo) > 0.75) {
                    oInput.addStyleClass("borderGreen");
                } else if (Number(confidenceNo) >= 0.50 && Number(confidenceNo) <= 0.75) {
                    oInput.addStyleClass("borderYellow");
                } else if (Number(confidenceNo) > 0) {
                    oInput.addStyleClass("borderRed");
                }
            }
        },

        _applyBorderColor: function (oControl, confidenceValue) {
            if (!oControl) {
                return;
            }

            // Remove all existing border classes
            oControl.removeStyleClass("borderGreen");
            oControl.removeStyleClass("borderYellow");
            oControl.removeStyleClass("borderRed");

            // Add appropriate border class based on confidence
            var confidence = Number(confidenceValue);
            if (confidence > 0.75) {
                oControl.addStyleClass("borderGreen");
            } else if (confidence >= 0.50 && confidence <= 0.75) {
                oControl.addStyleClass("borderYellow");
            } else if (confidence > 0) {
                oControl.addStyleClass("borderRed");
            }
        },

        _setLineItemConfidenceColors: function (lineItemsFieldsConfidence) {
            var that = this;
            var oTable = this.byId("lineItemsTable");

            if (!oTable || !lineItemsFieldsConfidence || lineItemsFieldsConfidence.length === 0) {
                return;
            }

            // Wait for table to be rendered
            setTimeout(function () {
                var aItems = oTable.getItems();

                aItems.forEach(function (oItem, index) {
                    if (lineItemsFieldsConfidence[index]) {
                        var confidence = lineItemsFieldsConfidence[index];
                        var aCells = oItem.getCells();

                        // Apply colors to each field
                        // Index 0 = Line Number (read-only, skip)

                        // Index 1 = Description
                        if (aCells[1] && confidence.description !== undefined) {
                            that._applyBorderColor(aCells[1], confidence.description);
                        }

                        // Index 2 = Material Number
                        if (aCells[2] && confidence.materialNumber !== undefined) {
                            that._applyBorderColor(aCells[2], confidence.materialNumber);
                        }

                        // Index 3 = Unit of Measure
                        if (aCells[3] && confidence.unitOfMeasure !== undefined) {
                            that._applyBorderColor(aCells[3], confidence.unitOfMeasure);
                        }

                        // Index 4 = Quantity
                        if (aCells[4] && confidence.quantity !== undefined) {
                            that._applyBorderColor(aCells[4], confidence.quantity);
                        }

                        // Index 5 = Unit Price
                        if (aCells[5] && confidence.unitPrice !== undefined) {
                            that._applyBorderColor(aCells[5], confidence.unitPrice);
                        }

                        // Index 6 = Amount
                        if (aCells[6] && confidence.netAmount !== undefined) {
                            that._applyBorderColor(aCells[6], confidence.netAmount);
                        }

                        // Index 7 = Delete Button (skip)
                    }
                });
            }, 100);
        },

        _fetchInvoiceData: function (sInstanceId) {
            var that = this;
            BusyIndicator.show(0);
            this._oWorkflowService.getInvoiceData(sInstanceId)
                .then(function (oInvoiceData) {
                    BusyIndicator.hide();
                    var oInvoiceModel = that.getView().getModel();
                    var oData = oInvoiceData || {};

                    // Set invoice data
                    var invoiceHeader = oData.invoiceHeader || {};
                    var sapValidation = oData.sapValidation || {};

                    oInvoiceModel.setProperty("/invoice", {
                        vendorName: invoiceHeader.senderName || null,
                        vendorTIN: invoiceHeader.taxId || null,
                        vendorAddress: invoiceHeader.senderAddress || null,
                        invoiceNumber: invoiceHeader.documentNumber || null,
                        invoiceDate: invoiceHeader.documentDate ? new Date(invoiceHeader.documentDate).toISOString().split("T")[0] : null,
                        purchaseOrderPONumber: invoiceHeader.purchaseOrderNumber || null,
                        currencyCode: invoiceHeader.currencyCode || null,
                        paymentTerms: invoiceHeader.paymentTerms || null,
                        companyName: invoiceHeader.receiverName || null,
                        companyAddress: invoiceHeader.receiverAddress || null,
                        companyTIN: invoiceHeader.receiverTaxId || null,
                        grossAmount: invoiceHeader.grossAmount ? invoiceHeader.grossAmount.toString() : null,
                        netAmount: invoiceHeader.netAmount ? invoiceHeader.netAmount.toString() : null,
                        discount: invoiceHeader.discount ? invoiceHeader.discount.toString() : null,
                        taxAmount: invoiceHeader.taxAmount ? invoiceHeader.taxAmount.toString() : null,
                        taxRate: invoiceHeader.taxRate || null,
                        taxDescription: invoiceHeader.taxName || null,
                        // Read-only fields from SAP Validation
                        message: sapValidation.message || null,
                        grossAmountSAP: sapValidation.grossAmountSAP || null,
                        taxType: sapValidation.taxType || null,
                        vendorID: sapValidation.vendorID || null,
                        vendorCode: sapValidation.vendorCode || null,
                        companyCode: sapValidation.companyCode || null,

                        sapPO: sapValidation.sapPO || null,
                        lineItems: that._processLineItems(oData)
                    });

                    // Populate Reject Dialog – Company Code, Vendor Code, SI Number
                    var oRejectModel = that.getView().getModel("reject");

                    // amendedcount from workflow payload
                    // var amendedCount = oInvoiceData?.custom?.amendedcount || "1";

                    // Values already normalized in invoice model
                    var oInvoice = oInvoiceModel.getProperty("/invoice");

                    var sCompanyCode = oInvoice.companyCode || "";
                    var sVendorCode = oInvoice.vendorCode || "";
                    var sSINumber = oInvoice.invoiceNumber || "";

                    // Set values into reject model (always editable)
                    oRejectModel.setProperty("/rejectionReasons/companyCode/comment", sCompanyCode);
                    oRejectModel.setProperty("/rejectionReasons/vendorCode/comment", sVendorCode);
                    oRejectModel.setProperty("/rejectionReasons/sINumber/comment", sSINumber);

                    // Get confidence data
                    var headerFieldsConfidence = oData.headerFieldsConfidence || {};

                    // Create mapping array with confidence ranges
                    var mainExtractionArray = [
                        {
                            id: "vendorNameInp",
                            confidentialRange: headerFieldsConfidence.senderName || 0
                        },
                        {
                            id: "vendorTinInput",
                            confidentialRange: headerFieldsConfidence.taxId || 0
                        },
                        {
                            id: "vendorAddressInput",
                            confidentialRange: headerFieldsConfidence.senderAddress || 0
                        },
                        {
                            id: "invoiceNumberInput",
                            confidentialRange: headerFieldsConfidence.documentNumber || 0
                        },
                        {
                            id: "invoiceDateInput",
                            confidentialRange: headerFieldsConfidence.documentDate || 0
                        },
                        {
                            id: "purchaseOrderPONumberInput",
                            confidentialRange: headerFieldsConfidence.purchaseOrderNumber || 0
                        },
                        {
                            id: "currencyCodeInput",
                            confidentialRange: headerFieldsConfidence.currencyCode || 0
                        },
                        {
                            id: "paymentTermsInput",
                            confidentialRange: headerFieldsConfidence.paymentTerms || 0
                        },
                        {
                            id: "companyNameInput",
                            confidentialRange: headerFieldsConfidence.receiverName || 0
                        },
                        {
                            id: "companyAddressInp",
                            confidentialRange: headerFieldsConfidence.receiverAddress || 0
                        },
                        {
                            id: "companyTinInput",
                            confidentialRange: headerFieldsConfidence.receiverTaxId || 0
                        },
                        {
                            id: "grossAmountInp",
                            confidentialRange: headerFieldsConfidence.grossAmount || 0
                        },
                        {
                            id: "netAmountInput",
                            confidentialRange: headerFieldsConfidence.netAmount || 0
                        },
                        {
                            id: "discountInput",
                            confidentialRange: headerFieldsConfidence.discount || 0
                        },
                        {
                            id: "taxRateInput",
                            confidentialRange: headerFieldsConfidence.taxRate || 0
                        },
                        {
                            id: "taxAmountInput",
                            confidentialRange: headerFieldsConfidence.taxAmount || 0
                        },
                        {
                            id: "taxDescriptionInput",
                            confidentialRange: headerFieldsConfidence.taxName || 0
                        }
                    ];

                    // Apply confidence colors to header fields (excluding read-only fields)
                    mainExtractionArray.forEach(function (ele) {
                        that._setConfidentialColor(ele.id, ele.confidentialRange);
                    });

                    // Apply line item confidence colors
                    var lineItemsFieldsConfidence = oData.lineItemsConfidence || [];
                    that._setLineItemConfidenceColors(lineItemsFieldsConfidence);

                    MessageToast.show("Invoice data loaded successfully");
                })
                .catch(function (error) {
                    BusyIndicator.hide();
                    MessageBox.error("Failed to fetch invoice data: " + error);
                });
        },

        _processLineItems: function (oData) {
            var lineItemsData = oData.invoiceLineItems || [];
            var aLineItems = [];

            if (lineItemsData.length > 0) {
                lineItemsData.forEach(function (item, index) {
                    aLineItems.push({
                        lineNumber: index + 1,
                        description: item.description || null,
                        materialNumber: item.materialNumber || null,
                        unitOfMeasure: item.unitOfMeasure || null,
                        quantity: item.quantity ? item.quantity.toString() : null,
                        unitPrice: item.unitPrice ? item.unitPrice.toString() : null,
                        amount: item.netAmount ? item.netAmount.toString() : null
                    });
                });
            } else {
                aLineItems.push({
                    lineNumber: 1,
                    description: "",
                    materialNumber: "",
                    unitOfMeasure: "",
                    quantity: "",
                    unitPrice: "",
                    amount: ""
                });
            }

            return aLineItems;
        },

        // validation logic

        _validateForm: function () {
            var oModel = this.getView().getModel();
            var oInvoice = oModel.getProperty("/invoice");
            var bValid = true;
            var aErrors = [];

            // Reset all value states first
            this.byId("invoiceDateInput").setValueState("None");
            this.byId("invoiceNumberInput").setValueState("None");
            this.byId("vendorTinInput").setValueState("None");
            this.byId("purchaseOrderPONumberInput").setValueState("None");
            this.byId("companyNameInput").setValueState("None");
            this.byId("companyTinInput").setValueState("None");
            this.byId("grossAmountInp").setValueState("None");

            // 1. Validate Invoice Date (MANDATORY)
            if (!oInvoice.invoiceDate || oInvoice.invoiceDate.trim() === "") {
                this.byId("invoiceDateInput").setValueState("Error");
                this.byId("invoiceDateInput").setValueStateText("Invoice Date is required");
                aErrors.push("Invoice Date");
                bValid = false;
            }

            // 2. Validate Vendor TIN (MANDATORY)
            if (!oInvoice.vendorTIN || oInvoice.vendorTIN.trim() === "") {
                this.byId("vendorTinInput").setValueState("Error");
                this.byId("vendorTinInput").setValueStateText("Vendor TIN is required");
                aErrors.push("Vendor TIN");
                bValid = false;
            }

            // 3. Validate Purchase Order Number (PO Reference) (MANDATORY)
            if (!oInvoice.purchaseOrderPONumber || oInvoice.purchaseOrderPONumber.trim() === "") {
                this.byId("purchaseOrderPONumberInput").setValueState("Error");
                this.byId("purchaseOrderPONumberInput").setValueStateText("Purchase Order Number is required");
                aErrors.push("Purchase Order Number");
                bValid = false;
            }

            // 4. Validate Company Name (MANDATORY)
            if (!oInvoice.companyName || oInvoice.companyName.trim() === "") {
                this.byId("companyNameInput").setValueState("Error");
                this.byId("companyNameInput").setValueStateText("Company Name is required");
                aErrors.push("Company Name");
                bValid = false;
            }

            // 5. Validate Company TIN (MANDATORY)
            if (!oInvoice.companyTIN || oInvoice.companyTIN.trim() === "") {
                this.byId("companyTinInput").setValueState("Error");
                this.byId("companyTinInput").setValueStateText("Company TIN is required");
                aErrors.push("Company TIN");
                bValid = false;
            }

            // 6. Validate Invoice Number (MANDATORY)
            if (!oInvoice.invoiceNumber || oInvoice.invoiceNumber.trim() === "") {
                this.byId("invoiceNumberInput").setValueState("Error");
                this.byId("invoiceNumberInput").setValueStateText("Invoice Number is required");
                aErrors.push("Invoice Number");
                bValid = false;
            }

            // 7. Validate Gross Amount in Invoice (MANDATORY)
            if (!oInvoice.grossAmount || oInvoice.grossAmount.trim() === "") {
                this.byId("grossAmountInp").setValueState("Error");
                this.byId("grossAmountInp").setValueStateText("Gross Amount in Invoice is required");
                aErrors.push("Gross Amount in Invoice");
                bValid = false;
            }


            // Show consolidated error message for the new mandatory fields if validation fails
            if (!bValid) {
                var sErrorMessage = "Please fill in the following mandatory fields:\n\n• " + aErrors.join("\n• ");
                MessageBox.error(sErrorMessage, {
                    title: "Validation Error"
                });
                return false;
            }

            // Original validation logic (kept as is)
            var bValidLineItem = oInvoice.lineItems.some(function (item) {
                return item.description && item.quantity && item.unitPrice;
            });

            if (!oInvoice.vendorName || !oInvoice.grossAmount || !bValidLineItem) {
                MessageBox.error("Please fill required fields.");
                return false;
            }

            return true;
        },

        onViewDocument: function () {
            BusyIndicator.show(0);
            this._oWorkflowService.viewInvoicePdf(this._sInstanceId)
                .finally(() => BusyIndicator.hide());
        },


        _submitInvoice: function (sDecision, sNewDropdown, oRejectionData) {
            var that = this;
            if (!this._sInstanceId) {
                MessageBox.error("No workflow instance ID available for submission.");
                return;
            }

            // Validate form before any submission
            if (!this._validateForm()) {
                return;
            }

            BusyIndicator.show(0);
            this._oWorkflowService.getTaskInstanceId(this._sInstanceId)
                .then(function () {
                    var oModel = that.getView().getModel();
                    var oInvoice = oModel.getProperty("/invoice");

                    if ((sDecision === "approve" || (sDecision === "reject" && !sNewDropdown)) && !that._validateForm()) {
                        BusyIndicator.hide();
                        return;
                    }

                    var oFormData = {
                        companyName: oInvoice.companyName || "",
                        companyAddress: oInvoice.companyAddress || "",
                        companyTIN: oInvoice.companyTIN || "",
                        vendorName: oInvoice.vendorName || "",
                        vendorTIN: oInvoice.vendorTIN || "",
                        vendorAddress: oInvoice.vendorAddress || "",
                        currencyCode: oInvoice.currencyCode || "",
                        invoiceDate: oInvoice.invoiceDate || "",
                        invoiceNumber: oInvoice.invoiceNumber || "",
                        taxDescription: oInvoice.taxDescription || "",
                        taxRate: parseFloat(oInvoice.taxRate) || 0,
                        taxAmount: parseFloat(oInvoice.taxAmount) || 0,
                        netAmount: parseFloat(oInvoice.netAmount) || 0,
                        grossAmount: parseFloat(oInvoice.grossAmount) || 0,
                        discount: parseFloat(oInvoice.discount) || 0,
                        paymentTerms: oInvoice.paymentTerms || "",
                        purchaseOrderPONumber: oInvoice.purchaseOrderPONumber || "",
                        invoiceLineItems: oInvoice.lineItems.filter(function (item) {
                            return item.description && item.quantity && item.unitPrice && item.amount;
                        }).map(function (item) {
                            return {
                                description: item.description,
                                materialNumber: item.materialNumber || "",
                                unitOfMeasure: item.unitOfMeasure || "",
                                amount: parseFloat(item.amount) || 0,
                                quantity: parseFloat(item.quantity) || 0,
                                unitPrice: parseFloat(item.unitPrice) || 0
                            };
                        })
                    };

                    // Add newDropdown field if provided (for Await PO or Cancel)
                    if (sNewDropdown) {
                        oFormData.newDropdown = sNewDropdown;
                    }

                    // Add rejection-specific fields
                    if (sDecision === "reject" && oRejectionData) {
                        // SM Headquarters and Contact Person (always required for rejection)
                        oFormData.sMHeadquartersLocation = oRejectionData.headquartersLocation || "";
                        oFormData.sMContactPersonName = oRejectionData.contactPersonName || "";
                        oFormData.companyCode = oRejectionData.companyCode || "";
                        oFormData.vendorCode = oRejectionData.vendorCode || "";
                        oFormData.sINumber = oRejectionData.sINumber || "";

                        // Company Name
                        oFormData.sMCompanyName = oRejectionData.companyName.selected;
                        if (oRejectionData.companyName.selected && oRejectionData.companyName.comment) {
                            oFormData.correctCompanyName = oRejectionData.companyName.comment;
                        }

                        // Company TIN
                        oFormData.sMCompanyTIN = oRejectionData.companyTIN.selected;
                        if (oRejectionData.companyTIN.selected && oRejectionData.companyTIN.comment) {
                            oFormData.correctCompanyTIN = oRejectionData.companyTIN.comment;
                        }

                        // Company Address
                        oFormData.sMCompanyAddress = oRejectionData.companyAddress.selected;
                        if (oRejectionData.companyAddress.selected && oRejectionData.companyAddress.comment) {
                            oFormData.correctCompanyAddress = oRejectionData.companyAddress.comment;
                        }

                        // Invoice Date
                        oFormData.invoiceDate_1 = oRejectionData.invoiceDate.selected;
                        if (oRejectionData.invoiceDate.selected && oRejectionData.invoiceDate.comment) {
                            oFormData.correctGRDate = oRejectionData.invoiceDate.comment;
                        }

                        // Description
                        oFormData.description_1 = oRejectionData.description.selected;
                        if (oRejectionData.description.selected && oRejectionData.description.comment) {
                            oFormData.correctItemDescription = oRejectionData.description.comment;
                        }

                        // VAT Amount
                        oFormData.vATAmount = oRejectionData.vatAmount.selected;
                        if (oRejectionData.vatAmount.selected && oRejectionData.vatAmount.comment) {
                            oFormData.correctVATAmount = oRejectionData.vatAmount.comment;
                        }

                        // Duplicate Copy
                        oFormData.duplicateInvoiceCopy = oRejectionData.duplicateCopy.selected;
                        if (oRejectionData.duplicateCopy.selected && oRejectionData.duplicateCopy.comment) {
                            oFormData.duplicateDetails = oRejectionData.duplicateCopy.comment;
                        }

                        // No Total Extended Price
                        oFormData.noTotalExtendedPrice = oRejectionData.noTotalExtendedPrice.selected;
                        if (oRejectionData.noTotalExtendedPrice.selected && oRejectionData.noTotalExtendedPrice.comment) {
                            oFormData.correctTotalExtendedPrice = oRejectionData.noTotalExtendedPrice.comment;
                        }

                        // No Total Invoice Amount
                        oFormData.noTotalInvoiceAmount = oRejectionData.noTotalInvoiceAmount.selected;
                        if (oRejectionData.noTotalInvoiceAmount.selected && oRejectionData.noTotalInvoiceAmount.comment) {
                            oFormData.correctTotalInvoiceAmount = oRejectionData.noTotalInvoiceAmount.comment;
                        }

                        // Invoice Number
                        oFormData.invoiceNumber_1 = oRejectionData.invoiceNumber.selected;
                        if (oRejectionData.invoiceNumber.selected && oRejectionData.invoiceNumber.comment) {
                            oFormData.correctedInvoiceNumber = oRejectionData.invoiceNumber.comment;
                        }

                        // Invoice Discrepancy
                        oFormData.discrepancy = oRejectionData.discrepancy.selected;
                        if (oRejectionData.discrepancy.selected && oRejectionData.discrepancy.comment) {
                            oFormData.discrepancyValue = oRejectionData.discrepancy.comment;
                        }

                    } else {
                        // For amend, await PO, or cancel, set all rejection flags to false
                        oFormData.vATAmount = false;
                        oFormData.invoiceDate_1 = false;
                        oFormData.description_1 = false;
                        oFormData.sMCompanyTIN = false;
                        oFormData.invoiceNumber_1 = false;
                        oFormData.sMCompanyAddress = false;
                        oFormData.noTotalInvoiceAmount = false;
                        oFormData.noTotalExtendedPrice = false;
                        oFormData.sMCompanyName = false;
                        oFormData.duplicateInvoiceCopy = false;
                        oFormData.discrepancy = false;
                    }

                    // Determine the success message based on action
                    var sSuccessMessage;
                    if (sDecision === "approve") {
                        sSuccessMessage = "Invoice Request Amended successfully!";
                    } else if (sDecision === "reject" && sNewDropdown === "Await PO") {
                        sSuccessMessage = "Invoice Request subjected to Await PO creation.";
                    } else if (sDecision === "reject" && sNewDropdown === "Cancel") {
                        sSuccessMessage = "Invoice Request Cancelled successfully.";
                    } else if (sDecision === "reject") {
                        sSuccessMessage = "Invoice Request Rejected Successfully!";
                    }

                    that._oWorkflowService.submitInvoice(oFormData, sDecision, that._sInstanceId, sSuccessMessage)
                        .then(function (response) {
                            BusyIndicator.hide();
                            // Show success message box with navigation on close
                            MessageBox.success(response.message, {
                                title: "Success",
                                onClose: function () {
                                    that.onNavBack();
                                }
                            });
                        })
                        .catch(function (error) {
                            BusyIndicator.hide();
                            MessageBox.error(`This form has already been amended. Please refresh the dashboard and try again.`);
                        });
                })
                .catch(function (error) {
                    BusyIndicator.hide();

                    // Check if this is the "task not ready" error
                    if (error.code === "TASK_NOT_READY" || error.message === "TASK_NOT_READY") {
                        MessageBox.error("This form has already been amended. Please refresh the dashboard and try again.", {
                            title: "Form Already Processed",
                            onClose: function () {
                                that.onNavBack();
                            }
                        });
                    } else {
                        // Show generic error for other types of errors
                        MessageBox.error("Failed to fetch task instances: " + error.message);
                    }
                });
        },

        onLineItemChange: function (oEvent) {
            var oModel = this.getView().getModel();
            var oContext = oEvent.getSource().getBindingContext();
            var sPath = oContext.getPath();
            var oItem = oModel.getProperty(sPath);
            var fQuantity = parseFloat(oItem.quantity) || 0;
            var fUnitPrice = parseFloat(oItem.unitPrice) || 0;
            oItem.amount = (fQuantity * fUnitPrice).toFixed(2);
            oModel.setProperty(sPath + "/amount", oItem.amount);
        },

        onAddLineItem: function () {
            var oModel = this.getView().getModel();
            var aItems = oModel.getProperty("/invoice/lineItems");

            var nextLine = aItems.length + 1;
            aItems.push({
                lineNumber: nextLine,
                description: "",
                materialNumber: "",
                unitOfMeasure: "",
                quantity: "",
                unitPrice: "",
                amount: ""
            });

            oModel.setProperty("/invoice/lineItems", aItems);
            MessageToast.show("New line item added");

            // Note: Newly added items won't have confidence data,
            // so they won't have colored borders (which is correct behavior)
        },

        onDeleteLineItem: function (oEvent) {
            var oModel = this.getView().getModel();
            var oContext = oEvent.getSource().getBindingContext();
            var sPath = oContext.getPath();
            var aItems = oModel.getProperty("/invoice/lineItems");
            var index = parseInt(sPath.split("/").pop());

            aItems.splice(index, 1);

            if (aItems.length === 0) {
                aItems.push({
                    lineNumber: 1,
                    description: "",
                    materialNumber: "",
                    unitOfMeasure: "",
                    quantity: "",
                    unitPrice: "",
                    amount: ""
                });
            }

            aItems.forEach((item, i) => { item.lineNumber = i + 1; });
            oModel.setProperty("/invoice/lineItems", aItems);

            MessageToast.show("Line item deleted");
        },

        onAmend: function () {
            this._submitInvoice("approve", "", null);
        },


        onReject: function () {
            var oView = this.getView();
            var oRejectModel = this.getView().getModel("reject");

            if (!this._oRejectDialog) {
                Fragment.load({
                    id: oView.getId(),
                    name: "invoice01_dev.view.RejectDialog",
                    controller: this
                }).then(function (oDialog) {
                    this._oRejectDialog = oDialog;
                    oView.addDependent(oDialog);
                    oDialog.setModel(oRejectModel);
                    oDialog.open();
                }.bind(this));
            } else {
                this._oRejectDialog.open();
            }
        },

        onCloseRejectDialog: function () {
            this._oRejectDialog.close();
            // this._resetRejectModel();
        },

        onSubmitRejectReasons: function () {
            var oModel = this.getView().getModel("reject");
            var oData = oModel.getData().rejectionReasons;

            var sHQ = oData.headquartersLocation.comment.trim();
            var sContact = oData.contactPersonName.comment.trim();
            var sCompanyCode = oData.companyCode?.comment?.trim() || "";
            var sVendorCode = oData.vendorCode?.comment?.trim() || "";
            var sSINumber = oData.sINumber?.comment?.trim() || "";

            // Validate mandatory required fields
            var aRequiredErrors = [];

            if (!sHQ) aRequiredErrors.push("SM Headquarters Location");
            if (!sContact) aRequiredErrors.push("SM Contact Person");
            if (!sCompanyCode) aRequiredErrors.push("Company Code");
            if (!sVendorCode) aRequiredErrors.push("Legacy Code");
            if (!sSINumber) aRequiredErrors.push("SI Number");

            if (aRequiredErrors.length > 0) {
                MessageBox.error(
                    "Please fill in the following mandatory fields:\n\n• " +
                    aRequiredErrors.join("\n• ")
                );
                return;
            }


            // Validate that selected checkboxes have comments
            var aValidationErrors = [];

            if (oData.companyName.selected && !oData.companyName.comment.trim()) {
                aValidationErrors.push("SM Company Name");
            }
            if (oData.companyTIN.selected && !oData.companyTIN.comment.trim()) {
                aValidationErrors.push("SM Company TIN");
            }
            if (oData.companyAddress.selected && !oData.companyAddress.comment.trim()) {
                aValidationErrors.push("SM Company Address");
            }
            if (oData.invoiceDate.selected && !oData.invoiceDate.comment.trim()) {
                aValidationErrors.push("Invoice Date");
            }
            if (oData.description.selected && !oData.description.comment.trim()) {
                aValidationErrors.push("Description");
            }
            if (oData.vatAmount.selected && !oData.vatAmount.comment.trim()) {
                aValidationErrors.push("VAT Amount");
            }
            if (oData.duplicateCopy.selected && !oData.duplicateCopy.comment.trim()) {
                aValidationErrors.push("Duplicate Invoice Copy");
            }
            if (oData.noTotalExtendedPrice.selected && !oData.noTotalExtendedPrice.comment.trim()) {
                aValidationErrors.push("No Total Extended Price");
            }
            if (oData.noTotalInvoiceAmount.selected && !oData.noTotalInvoiceAmount.comment.trim()) {
                aValidationErrors.push("No Total Invoice Amount");
            }
            if (oData.discrepancy.selected && !oData.discrepancy.comment.trim()) {
                aValidationErrors.push("Discrepancy");
            }

            if (aValidationErrors.length > 0) {
                var sErrorMessage = "Please enter remarks for the following fields:\n\n";
                aValidationErrors.forEach(function (sField, index) {
                    sErrorMessage += (index + 1) + ". " + sField + "\n";
                });
                MessageBox.error(sErrorMessage);
                return;
            }

            // Prepare rejection data with selected flags and comments
            var oRejectPayload = {
                headquartersLocation: sHQ,
                contactPersonName: sContact,
                companyCode: sCompanyCode,
                vendorCode: sVendorCode,
                sINumber: sSINumber,
                companyName: {
                    selected: oData.companyName.selected || false,
                    comment: (oData.companyName.selected && oData.companyName.comment) ? oData.companyName.comment.trim() : "No discrepancies observed"
                },
                companyTIN: {
                    selected: oData.companyTIN.selected || false,
                    comment: (oData.companyTIN.selected && oData.companyTIN.comment) ? oData.companyTIN.comment.trim() : "No discrepancies observed"
                },
                companyAddress: {
                    selected: oData.companyAddress.selected || false,
                    comment: (oData.companyAddress.selected && oData.companyAddress.comment) ? oData.companyAddress.comment.trim() : "No discrepancies observed"
                },
                invoiceDate: {
                    selected: oData.invoiceDate.selected || false,
                    comment: (oData.invoiceDate.selected && oData.invoiceDate.comment) ? oData.invoiceDate.comment.trim() : "No discrepancies observed"
                },
                description: {
                    selected: oData.description.selected || false,
                    comment: (oData.description.selected && oData.description.comment) ? oData.description.comment.trim() : "No discrepancies observed"
                },
                vatAmount: {
                    selected: oData.vatAmount.selected || false,
                    comment: (oData.vatAmount.selected && oData.vatAmount.comment) ? oData.vatAmount.comment.trim() : "No discrepancies observed"
                },
                duplicateCopy: {
                    selected: oData.duplicateCopy.selected || false,
                    comment: (oData.duplicateCopy.selected) ? "Please resubmit the original copy of the invoice" : "No discrepancies observed"
                },
                noTotalExtendedPrice: {
                    selected: oData.noTotalExtendedPrice.selected || false,
                    comment: (oData.noTotalExtendedPrice.selected && oData.noTotalExtendedPrice.comment) ? oData.noTotalExtendedPrice.comment.trim() : "No discrepancies observed"
                },
                noTotalInvoiceAmount: {
                    selected: oData.noTotalInvoiceAmount.selected || false,
                    comment: (oData.noTotalInvoiceAmount.selected && oData.noTotalInvoiceAmount.comment) ? oData.noTotalInvoiceAmount.comment.trim() : "No discrepancies observed"
                },
                invoiceNumber: {
                    selected: oData.invoiceNumber.selected || false,
                    comment: (oData.invoiceNumber.selected && oData.invoiceNumber.comment) ? oData.invoiceNumber.comment.trim() : "No discrepancies observed"
                },
                discrepancy: {
                    selected: oData.discrepancy.selected || false,
                    comment: (oData.discrepancy.selected && oData.discrepancy.comment) ? oData.discrepancy.comment.trim() : "No discrepancies observed"
                }
            };

            // sap.m.MessageToast.show("Rejection details added");
            this._oRejectDialog.close();
            console.log("oRejectPayload", oRejectPayload)
            this._submitInvoice("reject", "", oRejectPayload);
            // Reset the model after closing
            this._resetRejectModel();
        },

        onAwaitPO: function () {
            this._submitInvoice("reject", "Await PO", null);
        },

        onCancel: function () {
            this._submitInvoice("reject", "Cancel", null);
        },

        onNavBack: function () {
            var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
            oRouter.navTo("dashboard");
        },

        onExit: function () { }
    });
});