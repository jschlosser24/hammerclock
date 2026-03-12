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

import {Redirect, Stack} from 'expo-router';
import {useAuth} from "@clerk/clerk-expo";

export default function AuthRoutesLayout() {
    const {isSignedIn} = useAuth()

    if (isSignedIn) {
        return <Redirect href={'/(tabs)/dashboard'}/>
    }

    return <Stack/>
}