typedef unsigned long size_t;
typedef unsigned int uint32_t;

extern void *kw_module_alloc(size_t size);
extern void kw_module_free(const void *ptr);
extern int kw_module_print(const char *message);

volatile uint32_t module_counter = 0x12345678;

int module_entry(void)
{
    uint32_t *ptr = (uint32_t *)kw_module_alloc(sizeof(uint32_t));

    if (!ptr)
        return -1;

    *ptr = 0xabcdef01;

    uint32_t value = *ptr;

    kw_module_free(ptr);

    module_counter++;

    kw_module_print("PIC module allocated and freed kernel memory.");

    return value == 0xabcdef01 ? 1 : -2;
}

uint32_t module_get_counter(void)
{
    return module_counter;
}
