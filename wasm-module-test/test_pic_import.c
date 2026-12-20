typedef unsigned int uint32_t;

extern int kw_module_print(const char *message);

volatile uint32_t module_counter = 0x12345678;

int module_entry(void)
{
    module_counter++;

    int result = kw_module_print(
        "Hello from a PIC module importing the kernel!"
    );

    return result;
}

uint32_t module_get_counter(void)
{
    return module_counter;
}
