/*
 * Hammer & Clock – Proprietary Software
 * Copyright © 2026 Joe Schlosser. All rights reserved.
 *
 * This source code is the private, confidential property of Joe Schlosser.
 * Unauthorized copying, modification, distribution, use, or disclosure
 * of this file or any part of it, by any medium whatsoever, is strictly
 * prohibited except with express prior written permission.
 *
 * See the LICENSE file in the root directory for full terms.
 */

import React from 'react';
import {Document, Image, Page, StyleSheet, Text, View,} from '@react-pdf/renderer';
import {InvoiceItem} from '@/hooks/useInvoice';
import {Client, User} from '@/lib/types';

interface InvoiceFormatBProps {
    client: Client;
    user: User;
    items: InvoiceItem[];
    total: number;
    invoiceNumber: string;
    invoiceDate: string;
    dueDate: string;
}

const styles = StyleSheet.create({
    page: {
        padding: 30,
        fontSize: 10,
        fontFamily: 'Helvetica',
    },
    header: {
        marginBottom: 30,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    logoSection: {
        flex: 1,
    },
    logo: {
        width: 100,
        height: 50,
        marginBottom: 10,
        objectFit: 'contain',
    },
    companyName: {
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 5,
    },
    invoiceInfo: {
        flex: 1,
        textAlign: 'right',
    },
    invoiceTitle: {
        fontSize: 28,
        fontWeight: 'bold',
        marginBottom: 10,
        color: '#1a1a1a',
    },
    detailsRow: {
        marginBottom: 4,
    },
    detailLabel: {
        fontWeight: 'bold',
        display: 'flex', // This was changed from inline
    },
    detailValue: {
        display: 'flex', // This was changed from inline
        marginLeft: 10,
    },
    section: {
        marginBottom: 20,
    },
    sectionHeader: {
        fontSize: 11,
        fontWeight: 'bold',
        backgroundColor: '#e8e8e8',
        padding: 8,
        marginBottom: 10,
        textTransform: 'uppercase',
    },
    addressBlock: {
        marginBottom: 4,
        fontSize: 10,
    },
    itemsContainer: {
        marginBottom: 20,
    },
    itemsHeader: {
        flexDirection: 'row',
        backgroundColor: '#f5f5f5',
        padding: 8,
        marginBottom: 5,
        borderBottomWidth: 2,
        borderBottomColor: '#333',
    },
    itemsHeaderCell: {
        fontWeight: 'bold',
        fontSize: 10,
    },
    itemRow: {
        flexDirection: 'row',
        paddingTop: 6,
        paddingBottom: 6,
        borderBottomWidth: 1,
        borderBottomColor: '#e0e0e0',
        alignItems: 'center',
    },
    descriptionCol: {
        flex: 4,
    },
    quantityCol: {
        flex: 1,
        textAlign: 'right',
    },
    priceCol: {
        flex: 1.5,
        textAlign: 'right',
    },
    amountCol: {
        flex: 1.5,
        textAlign: 'right',
    },
    totalsContainer: {
        marginTop: 20,
        paddingTop: 15,
        borderTopWidth: 2,
        borderTopColor: '#333',
    },
    totalRow: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        marginBottom: 8,
    },
    totalLabel: {
        flex: 2,
        textAlign: 'right',
        fontWeight: 'bold',
    },
    totalAmount: {
        flex: 1.5,
        textAlign: 'right',
        fontWeight: 'bold',
    },
    finalTotal: {
        fontSize: 14,
        marginTop: 5,
        paddingTop: 5,
        borderTopWidth: 2,
        borderTopColor: '#000',
    },
    notes: {
        marginTop: 20,
        padding: 10,
        backgroundColor: '#f9f9f9',
        fontSize: 9,
    },
    notesTitle: {
        fontWeight: 'bold',
        marginBottom: 5,
    },
    footer: {
        marginTop: 20,
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: '#ccc',
        textAlign: 'center',
        fontSize: 9,
        color: '#666',
    },
});

export const InvoiceFormatB: React.FC<InvoiceFormatBProps> = ({
                                                                  client,
                                                                  user,
                                                                  items,
                                                                  total,
                                                                  invoiceNumber,
                                                                  invoiceDate,
                                                                  dueDate,
                                                              }) => {
    const formatCurrency = (amount: number): string => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
        }).format(amount);
    };

    const formatDate = (dateString: string): string => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        });
    };

    return (
        <Document>
            <Page size="A4" style={styles.page}>
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.logoSection}>
                        {user.company_logo_url && (
                            <Image
                                src={user.company_logo_url}
                                style={styles.logo}
                            />
                        )}
                        <Text style={styles.companyName}>
                            {user.first_name} {user.last_name}
                        </Text>
                    </View>
                    <View style={styles.invoiceInfo}>
                        <Text style={styles.invoiceTitle}>INVOICE</Text>
                        <View style={styles.detailsRow}>
                            <Text style={styles.detailLabel}>Invoice #:</Text>
                            <Text style={styles.detailValue}>{invoiceNumber}</Text>
                        </View>
                        <View style={styles.detailsRow}>
                            <Text style={styles.detailLabel}>Date:</Text>
                            <Text style={styles.detailValue}>{formatDate(invoiceDate)}</Text>
                        </View>
                        <View style={styles.detailsRow}>
                            <Text style={styles.detailLabel}>Due:</Text>
                            <Text style={styles.detailValue}>{formatDate(dueDate)}</Text>
                        </View>
                    </View>
                </View>

                {/* Billing Info */}
                <View style={styles.section}>
                    <Text style={styles.sectionHeader}>Bill To:</Text>
                    <Text style={styles.addressBlock}>
                        {client.first_name} {client.last_name}
                    </Text>
                    {client.first_street && (
                        <Text style={styles.addressBlock}>{client.first_street}</Text>
                    )}
                    {client.second_street && (
                        <Text style={styles.addressBlock}>{client.second_street}</Text>
                    )}
                    {(client.city || client.state || client.zip) && (
                        <Text style={styles.addressBlock}>
                            {client.city}
                            {client.state ? `, ${client.state}` : ''}
                            {client.zip ? ` ${client.zip}` : ''}
                        </Text>
                    )}
                    {client.email && (
                        <Text style={styles.addressBlock}>{client.email}</Text>
                    )}
                    {client.phone && (
                        <Text style={styles.addressBlock}>{client.phone}</Text>
                    )}
                </View>

                {/* Items */}
                <View style={styles.itemsContainer}>
                    <View style={styles.itemsHeader}>
                        <View style={[styles.descriptionCol, styles.itemsHeaderCell]}>
                            <Text>Description</Text>
                        </View>
                        <View style={[styles.quantityCol, styles.itemsHeaderCell]}>
                            <Text>Qty</Text>
                        </View>
                        <View style={[styles.priceCol, styles.itemsHeaderCell]}>
                            <Text>Unit Price</Text>
                        </View>
                        <View style={[styles.amountCol, styles.itemsHeaderCell]}>
                            <Text>Amount</Text>
                        </View>
                    </View>

                    {items.map((item) => (
                        <View key={item.id} style={styles.itemRow}>
                            <View style={styles.descriptionCol}>
                                <Text>{item.description}</Text>
                            </View>
                            <View style={styles.quantityCol}>
                                <Text>{item.quantity.toFixed(2)}</Text>
                            </View>
                            <View style={styles.priceCol}>
                                <Text>{formatCurrency(item.unit_price)}</Text>
                            </View>
                            <View style={styles.amountCol}>
                                <Text>{formatCurrency(item.total)}</Text>
                            </View>
                        </View>
                    ))}
                </View>

                {/* Totals */}
                <View style={styles.totalsContainer}>
                    <View style={styles.totalRow}>
                        <Text style={styles.totalLabel}>Subtotal:</Text>
                        <Text style={styles.totalAmount}>{formatCurrency(total)}</Text>
                    </View>
                    <View style={styles.totalRow}>
                        <Text style={styles.totalLabel}>Tax:</Text>
                        <Text style={styles.totalAmount}>{formatCurrency(0)}</Text>
                    </View>
                    <View style={styles.totalRow}>
                        <Text style={styles.totalLabel}>Discount:</Text>
                        <Text style={styles.totalAmount}>{formatCurrency(0)}</Text>
                    </View>
                    <View style={[styles.totalRow, styles.finalTotal]}>
                        <Text style={styles.totalLabel}>TOTAL DUE:</Text>
                        <Text style={styles.totalAmount}>{formatCurrency(total)}</Text>
                    </View>
                </View>

                {/* Notes */}
                <View style={styles.notes}>
                    <Text style={styles.notesTitle}>Notes:</Text>
                    <Text>Thank you for your business. Please make payment by the due date.</Text>
                </View>

                {/* Footer */}
                <View style={styles.footer}>
                    <Text>© {new Date().getFullYear()} {user.first_name} {user.last_name}. All rights reserved.</Text>
                </View>
            </Page>
        </Document>
    );
};

