import React from 'react';
import { toast } from '@/hooks/use-toast';
import { ErrorToast } from '@/components/ErrorToast';
import { ErrResp, ErrorDetails, ERROR_TAXONOMY, createFallbackError } from '@/lib/errors';

/**
 * Unified error handling utilities for consistent error display across the app
 */

interface ShowErrorOptions {
  onRetry?: () => void;
  className?: string;
}

/**
 * Display an error from an edge function API response
 */
export function showApiError(
  resp: ErrResp | null | undefined, 
  fallback: ErrorDetails,
  options: ShowErrorOptions = {}
) {
  const { error, request_id, details } = resp ?? {};
  const errorDetails = error ?? fallback;
  
  const title = `${errorDetails.name} (${errorDetails.code})`;
  
  toast({
    title: "Error",
    description: React.createElement(ErrorToast, {
      title,
      message: errorDetails.message,
      requestId: request_id,
      details,
      onRetry: options.onRetry,
      className: options.className,
    }),
    variant: "destructive",
    duration: 8000, // Longer duration for error messages
  });
}

/**
 * Display a network/connectivity error
 */
export function showNetworkError(options: ShowErrorOptions = {}) {
  const error = ERROR_TAXONOMY.NET.OFFLINE;
  const title = `${error.name} (${error.code})`;
  
  toast({
    title: "Connection Error",
    description: React.createElement(ErrorToast, {
      title,
      message: error.message,
      onRetry: options.onRetry,
      className: options.className,
    }),
    variant: "destructive",
    duration: 6000,
  });
}

/**
 * Display a generic unexpected error
 */
export function showUnexpectedError(
  message?: string, 
  details?: unknown,
  options: ShowErrorOptions = {}
) {
  const error = createFallbackError(message);
  const title = `${error.name} (${error.code})`;
  
  toast({
    title: "Unexpected Error",
    description: React.createElement(ErrorToast, {
      title,
      message: error.message,
      details,
      onRetry: options.onRetry,
      className: options.className,
    }),
    variant: "destructive",
    duration: 8000,
  });
}

/**
 * Check if a response is an error response
 */
export function isErrorResponse(resp: any): resp is ErrResp {
  return resp && resp.ok === false && resp.error;
}

/**
 * Check if error is a network/fetch error
 */
export function isNetworkError(error: unknown): boolean {
  const errorStr = String(error);
  return (
    errorStr.includes('fetch') ||
    errorStr.includes('NetworkError') ||
    errorStr.includes('Failed to fetch') ||
    errorStr.includes('ERR_NETWORK') ||
    errorStr.includes('ERR_INTERNET_DISCONNECTED')
  );
}

/**
 * Wrapper for supabase.functions.invoke with consistent error handling
 */
export async function invokeWithErrorHandling<T = unknown>(
  supabase: any,
  functionName: string,
  options: { body?: any } = {},
  context?: string
): Promise<{ data: T | null; error: ErrResp | null }> {
  try {
    const { data, error: supabaseError } = await supabase.functions.invoke(functionName, options);
    
    if (supabaseError) {
      throw supabaseError;
    }
    
    // Check if the response indicates an error
    if (data && data.ok === false) {
      return { data: null, error: data as ErrResp };
    }
    
    return { data: data?.data || data, error: null };
  } catch (error) {
    // Handle network errors or other exceptions
    const fallbackError: ErrResp = {
      ok: false,
      error: isNetworkError(error) 
        ? ERROR_TAXONOMY.NET.OFFLINE
        : createFallbackError(String(error)),
      request_id: crypto.randomUUID(),
      details: process.env.NODE_ENV === 'development' ? { raw: String(error) } : undefined
    };
    
    return { data: null, error: fallbackError };
  }
}

/**
 * Show error with automatic retry for network errors
 */
export function showErrorWithRetry(
  error: ErrResp | null | undefined,
  fallback: ErrorDetails,
  retryFn: () => void
) {
  const isNetErr = error?.error?.code === 'NET.OFFLINE';
  
  showApiError(error, fallback, {
    onRetry: isNetErr ? retryFn : undefined
  });
}

/**
 * Context-specific error fallbacks for different parts of the app
 */
export const ERROR_CONTEXTS = {
  demo: ERROR_TAXONOMY.DEMO.CREATE_FAILED,
  order: ERROR_TAXONOMY.ORDER.CREATE_FAILED,
  pos: ERROR_TAXONOMY.POS.MENU_LOAD_FAILED,
  qr: ERROR_TAXONOMY.QR.TABLE_UNKNOWN,
  payment: ERROR_TAXONOMY.PAY.INIT_FAILED,
  auth: ERROR_TAXONOMY.AUTH.NOT_SIGNED_IN,
} as const;