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

interface InvoiceTemplateProps {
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
        padding: 40,
        fontSize: 11,
        fontFamily: 'Helvetica',
    },
    header: {
        marginBottom: 40,
        borderBottomWidth: 1,
        borderBottomColor: '#000',
        paddingBottom: 10,
    },
    logoSection: {
        marginBottom: 20,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    logo: {
        width: 120,
        height: 60,
        objectFit: 'contain',
    },
    companyInfo: {
        fontSize: 14,
        fontWeight: 'bold',
        marginBottom: 5,
    },
    invoiceTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        textAlign: 'right',
    },
    section: {
        marginBottom: 20,
    },
    sectionTitle: {
        fontSize: 12,
        fontWeight: 'bold',
        marginBottom: 8,
        borderBottomWidth: 1,
        borderBottomColor: '#333',
        paddingBottom: 4,
    },
    row: {
        flexDirection: 'row',
        marginBottom: 5,
    },
    label: {
        fontWeight: 'bold',
        width: 100,
    },
    value: {
        flex: 1,
    },
    table: {
        marginBottom: 20,
        borderWidth: 1,
        borderColor: '#000',
    },
    tableHeader: {
        backgroundColor: '#f0f0f0',
        fontWeight: 'bold',
    },
    tableCell: {
        padding: 8,
        borderRightWidth: 1,
        borderRightColor: '#000',
    },
    tableHeaderCell: {
        padding: 8,
        borderRightWidth: 1,
        borderRightColor: '#000',
        backgroundColor: '#f0f0f0',
        fontWeight: 'bold',
    },
    totalsSection: {
        marginTop: 20,
        paddingTop: 10,
        borderTopWidth: 2,
        borderTopColor: '#000',
    },
    totalRow: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        marginBottom: 5,
    },
    totalLabel: {
        fontWeight: 'bold',
        width: 150,
        textAlign: 'right',
    },
    totalAmount: {
        fontWeight: 'bold',
        width: 100,
        textAlign: 'right',
    },
    footer: {
        marginTop: 40,
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: '#ccc',
        textAlign: 'center',
        fontSize: 10,
        color: '#666',
    },
});

export const InvoiceTemplate: React.FC<InvoiceTemplateProps> = ({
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
            month: 'long',
            day: 'numeric',
        });
    };

    return (
        <Document>
            <Page size="A4" style={styles.page}>
                {/* Header with Logo and Title */}
                <View style={styles.header}>
                    <View style={styles.logoSection}>
                        <View>
                            {user.company_logo_url && (
                                <Image
                                    src={user.company_logo_url}
                                    style={styles.logo}
                                />
                            )}
                            <Text style={styles.companyInfo}>
                                {user.first_name} {user.last_name}
                            </Text>
                        </View>
                        <View>
                            <Text style={styles.invoiceTitle}>INVOICE</Text>
                        </View>
                    </View>
                </View>

                {/* Invoice Details */}
                <View style={styles.section}>
                    <View style={styles.row}>
                        <Text style={styles.label}>Invoice #:</Text>
                        <Text style={styles.value}>{invoiceNumber}</Text>
                    </View>
                    <View style={styles.row}>
                        <Text style={styles.label}>Date:</Text>
                        <Text style={styles.value}>{formatDate(invoiceDate)}</Text>
                    </View>
                    <View style={styles.row}>
                        <Text style={styles.label}>Due Date:</Text>
                        <Text style={styles.value}>{formatDate(dueDate)}</Text>
                    </View>
                </View>

                {/* Bill To */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>BILL TO:</Text>
                    <Text style={{marginBottom: 4}}>
                        {client.first_name} {client.last_name}
                    </Text>
                    {client.first_street && (
                        <Text style={{marginBottom: 4}}>{client.first_street}</Text>
                    )}
                    {client.second_street && (
                        <Text style={{marginBottom: 4}}>{client.second_street}</Text>
                    )}
                    {client.city && (
                        <Text>
                            {client.city}
                            {client.state ? `, ${client.state}` : ''}
                            {client.zip ? ` ${client.zip}` : ''}
                        </Text>
                    )}
                </View>

                {/* Items Table */}
                <View style={styles.table}>
                    <View style={[styles.row, styles.tableHeader]}>
                        <View style={{flex: 3, ...styles.tableHeaderCell}}>
                            <Text>Description</Text>
                        </View>
                        <View style={{flex: 1, ...styles.tableHeaderCell}}>
                            <Text>Quantity</Text>
                        </View>
                        <View style={{flex: 1, ...styles.tableHeaderCell}}>
                            <Text>Unit Price</Text>
                        </View>
                        <View style={{flex: 1, ...styles.tableHeaderCell}}>
                            <Text>Amount</Text>
                        </View>
                    </View>

                    {items.map((item) => (
                        <View key={item.id} style={styles.row}>
                            <View style={{flex: 3, ...styles.tableCell}}>
                                <Text>{item.description}</Text>
                            </View>
                            <View style={{flex: 1, ...styles.tableCell}}>
                                <Text>{item.quantity.toFixed(2)}</Text>
                            </View>
                            <View style={{flex: 1, ...styles.tableCell}}>
                                <Text>{formatCurrency(item.unit_price)}</Text>
                            </View>
                            <View style={{flex: 1, ...styles.tableCell}}>
                                <Text>{formatCurrency(item.total)}</Text>
                            </View>
                        </View>
                    ))}
                </View>

                {/* Totals */}
                <View style={styles.totalsSection}>
                    <View style={styles.totalRow}>
                        <Text style={styles.totalLabel}>TOTAL:</Text>
                        <Text style={styles.totalAmount}>{formatCurrency(total)}</Text>
                    </View>
                </View>

                {/* Footer */}
                <View style={styles.footer}>
                    <Text>Thank you for your business!</Text>
                </View>
            </Page>
        </Document>
    );
};

