typedef unsigned int uint32_t;

extern int kw_module_print(const char *message);
extern int missing_kernel_function(int value);

volatile uint32_t module_value = 123;

int module_call_missing(void)
{
    return missing_kernel_function(module_value);
}

void module_init_message(void)
{
    kw_module_print("This should never execute.");
}
