/**
 * eslint-disable @sap/ui5-jsdocs/no-jsdoc
 */

sap.ui.define([
    "sap/ui/core/UIComponent",
    "sap/ui/Device",
    "project4/model/models"
], function (UIComponent, Device, models) {
    "use strict";

    return UIComponent.extend("project4.Component", {
        metadata: {
            manifest: "json"
        },

        /**
         * Called automatically by UI5 during app initialization.
         * @public
         */
        init: function () {
            // call the base component's init function
            UIComponent.prototype.init.apply(this, arguments);

            // initialize router
            this.getRouter().initialize();

            // set device model
            this.setModel(models.createDeviceModel(), "device");

            // --- Initialize change tracking model ---
            const sStoredChanges = localStorage.getItem("changeHistory");
            const oInitialData = sStoredChanges ? JSON.parse(sStoredChanges) : { changedItems: [] };
            const oChangesModel = new sap.ui.model.json.JSONModel(oInitialData);
            this.setModel(oChangesModel, "changes");

            // --- OData V4: Le modèle par défaut est maintenant ZUI_MACCTX_V4 ---
            const oODataModel = this.getModel();

            if (!oODataModel) {
                console.error("❌ OData model V4 not found.");
                return;
            }

            // --- OData V4: Lecture via bindList car .read() n'existe plus ---
            const oListBinding = oODataModel.bindList("/AnnotationList", null, null, null, {
                $select: "AnmerkungsID,DocumentStatus,Status" // Ajout de Status pour la logique de merge
            });

            oListBinding.requestContexts(0, 100).then((aContexts) => {
                console.log("✅ AnnotationList loaded successfully");

                const aMacclist = aContexts.map(oCtx => oCtx.getObject());
                const aChangedItems = oChangesModel.getProperty("/changedItems");

                // Merge server data with locally stored changes
                aMacclist.forEach(oMacItem => {
                    const bExists = aChangedItems.some(oChangeItem =>
                        oChangeItem.AnmerkungsID === oMacItem.AnmerkungsID
                    );
                    if (!bExists) {
                        aChangedItems.push({
                            AnmerkungsID: oMacItem.AnmerkungsID,
                            Status: "fehlende daten",
                            ChangeFeld: ""
                        });
                    }
                });

                // Group changed items by status
                // Correction : OData V4 est sensible à la casse. Le snippet montre "Vorerfasst" et "exported".
                const aVorerfasst = aChangedItems.filter(item => item.Status?.toLowerCase() === "vorerfasst" || item.DocumentStatus === "Vorerfasst");
                const aFehlendeDaten = aChangedItems.filter(item => item.Status?.toLowerCase() === "fehlende daten");

                // Optionally sort or merge them
                const aGroupedItems = aVorerfasst.concat(aFehlendeDaten);

                // Update model
                oChangesModel.setProperty("/changedItems", aGroupedItems);
                console.log("🟢 Change model updated:", aGroupedItems);
            }).catch((oError) => {
                console.error("❌ Error reading AnnotationList:", oError);
            });
        }
    });
});
